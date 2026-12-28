import fs from "node:fs";
import path from "node:path";
import { computeRecordHash, GENESIS_HASH } from "./hash.js";

const MAX_LINES_PER_SEGMENT = 500;

export const DEFAULT_NVS = {
  t_set: 15.0,
  rh_set: 65.0,
  hyst_t: 0.5,
  hyst_rh: 3.0,
  kp: 65.0,
  ki: 1.2,
  kd: 40.0,
  mode: "PID",
  synced_seq: 0,
};

/**
 * Simulates ESP32-S3 NVS (Preferences) + 16MB Flash LittleFS segmented JSONL logger
 * with brownout truncated-line recovery.
 */
export class SimStorage {
  constructor(stateDir) {
    this.stateDir = stateDir;
    this.logsDir = path.join(stateDir, "logs");
    this.nvsPath = path.join(stateDir, "nvs.json");

    this.nvs = { ...DEFAULT_NVS };
    this.lastSeq = 0;
    this.lastHash = GENESIS_HASH;
    this.currentSegmentIndex = 1;
    this.currentSegmentCount = 0;
    this.discardedCorruptLines = 0;
  }

  init() {
    fs.mkdirSync(this.logsDir, { recursive: true });
    this._loadNvs();
    this._recoverHashChainFromSegments();
    if (this.nvs.synced_seq > this.lastSeq) {
      this.nvs.synced_seq = this.lastSeq;
      this.saveNvs();
    }
  }

  _loadNvs() {
    if (!fs.existsSync(this.nvsPath)) {
      this.saveNvs();
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.nvsPath, "utf8"));
      this.nvs = { ...DEFAULT_NVS, ...raw };
    } catch {
      this.nvs = { ...DEFAULT_NVS };
      this.saveNvs();
    }
  }

  saveNvs(patch = {}) {
    this.nvs = { ...this.nvs, ...patch };
    const tmpPath = `${this.nvsPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.nvs, null, 2), "utf8");
    fs.renameSync(tmpPath, this.nvsPath);
  }

  _segmentFilename(index) {
    return path.join(this.logsDir, `seg_${String(index).padStart(5, "0")}.jsonl`);
  }

  _listSegmentFiles() {
    if (!fs.existsSync(this.logsDir)) return [];
    return fs
      .readdirSync(this.logsDir)
      .filter((f) => /^seg_\d{5}\.jsonl$/.test(f))
      .sort()
      .map((f) => ({
        index: Number(f.slice(4, 9)),
        fullPath: path.join(this.logsDir, f),
      }));
  }

  /**
   * Scans existing segment files, strips any trailing truncated/corrupted line
   * (simulating sudden power loss during LittleFS write), and restores lastSeq & lastHash.
   */
  _recoverHashChainFromSegments() {
    const segments = this._listSegmentFiles();
    if (segments.length === 0) {
      this.lastSeq = 0;
      this.lastHash = GENESIS_HASH;
      this.currentSegmentIndex = 1;
      this.currentSegmentCount = 0;
      return;
    }

    let runningSeq = 0;
    let runningHash = GENESIS_HASH;

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const rawContent = fs.readFileSync(seg.fullPath, "utf8");
      const rawLines = rawContent.split("\n").filter((l) => l.trim().length > 0);
      const validLines = [];
      let truncated = false;

      for (const line of rawLines) {
        try {
          if (!line.trim().endsWith("}")) {
            throw new Error("Truncated JSONL line");
          }
          const rec = JSON.parse(line);
          const expectedHash = computeRecordHash(rec);
          if (
            rec.seq !== runningSeq + 1 ||
            rec.prev_hash !== runningHash ||
            rec.hash !== expectedHash
          ) {
            throw new Error(`Chain mismatch at seq=${rec.seq}`);
          }
          runningSeq = rec.seq;
          runningHash = rec.hash;
          validLines.push(JSON.stringify(rec));
        } catch {
          this.discardedCorruptLines += 1;
          truncated = true;
          break;
        }
      }

      if (truncated) {
        const sanitized = validLines.length > 0 ? `${validLines.join("\n")}\n` : "";
        fs.writeFileSync(seg.fullPath, sanitized, "utf8");
        // Remove any subsequent segments after a truncated tail
        for (let rem = sIdx + 1; rem < segments.length; rem++) {
          fs.rmSync(segments[rem].fullPath, { force: true });
        }
        this.currentSegmentIndex = seg.index;
        this.currentSegmentCount = validLines.length;
        break;
      }

      this.currentSegmentIndex = seg.index;
      this.currentSegmentCount = validLines.length;
    }

    this.lastSeq = runningSeq;
    this.lastHash = runningHash;
  }

  /**
   * Assigns monotonic seq + prev_hash + SHA-256 hash, then atomically writes one JSONL line + fsync.
   */
  appendRecord(draftRecord) {
    const seq = this.lastSeq + 1;
    const prev_hash = this.lastHash;
    const record = {
      ...draftRecord,
      seq,
      prev_hash,
    };
    record.hash = computeRecordHash(record);

    if (this.currentSegmentCount >= MAX_LINES_PER_SEGMENT) {
      this.currentSegmentIndex += 1;
      this.currentSegmentCount = 0;
    }

    const segPath = this._segmentFilename(this.currentSegmentIndex);
    const fd = fs.openSync(segPath, "a");
    try {
      fs.writeSync(fd, `${JSON.stringify(record)}\n`, null, "utf8");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }

    this.lastSeq = seq;
    this.lastHash = record.hash;
    this.currentSegmentCount += 1;
    return record;
  }

  /**
   * Reads up to maxCount unsynced records strictly after afterSeq.
   */
  readUnsyncedBatch(afterSeq = this.nvs.synced_seq, maxCount = 10) {
    const results = [];
    const segments = this._listSegmentFiles();

    for (const seg of segments) {
      const content = fs.readFileSync(seg.fullPath, "utf8");
      const lines = content.split("\n");
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const rec = JSON.parse(line);
          if (rec.seq > afterSeq) {
            results.push(rec);
            if (results.length >= maxCount) {
              return results;
            }
          }
        } catch {
          // Ignore malformed lines
        }
      }
    }
    return results;
  }

  readAllRecords() {
    return this.readUnsyncedBatch(0, Number.MAX_SAFE_INTEGER);
  }

  markSyncedUpTo(ackSeq) {
    if (typeof ackSeq === "number" && ackSeq > this.nvs.synced_seq) {
      const clamped = Math.min(ackSeq, this.lastSeq);
      this.saveNvs({ synced_seq: clamped });
    }
  }

  resetAll() {
    if (fs.existsSync(this.stateDir)) {
      fs.rmSync(this.stateDir, { recursive: true, force: true });
    }
    this.nvs = { ...DEFAULT_NVS };
    this.lastSeq = 0;
    this.lastHash = GENESIS_HASH;
    this.currentSegmentIndex = 1;
    this.currentSegmentCount = 0;
    this.init();
  }
}
