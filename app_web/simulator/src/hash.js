import crypto from "node:crypto";

export const GENESIS_HASH =
  "0000000000000000000000000000000000000000000000000000000000000000";

export const SENTINEL_SHT30_ERR = -999.0;
export const SENTINEL_DS18B20_ERR = -127.0;

/**
 * Formats a float to 2 decimal places with negative-zero guard,
 * matching snprintf("%.2f") across C++ / Node.js / Python.
 */
export function fmt2(value) {
  if (typeof value !== "number" || Number.isNaN(value) || !Number.isFinite(value)) {
    return "-999.00";
  }
  const normalized = Math.abs(value) < 0.005 ? 0.0 : value;
  return normalized.toFixed(2);
}

/**
 * Rounds numeric payload field to 2 decimals without negative zero.
 */
export function round2(value) {
  return Number(fmt2(value));
}

export function b2i(flag) {
  return flag ? "1" : "0";
}

/**
 * Builds the exact 19-field pipe-delimited canonical string per 02_MQTT_SCHEMA_AND_HASH.md:
 * {box_id}|{seq}|{ts}|{ts_synced}|{msg_type}|{state}|{mode}|{alarm_code}|{t_box}|{rh_box}|{t_hot}|{t_set}|{rh_set}|{rpwm}|{lpwm}|{hum}|{door}|{pwr}|{prev_hash}
 */
export function buildCanonicalString(rec) {
  if (rec.msg_type !== "TELEMETRY" && rec.msg_type !== "EVENT") {
    throw new Error(`Invalid canonical msg_type: ${rec.msg_type}`);
  }
  return [
    rec.box_id,
    String(rec.seq),
    String(rec.ts),
    b2i(rec.ts_synced),
    rec.msg_type,
    rec.state,
    rec.mode,
    rec.alarm_code,
    fmt2(rec.t_box),
    fmt2(rec.rh_box),
    fmt2(rec.t_hot),
    fmt2(rec.t_set),
    fmt2(rec.rh_set),
    String(rec.rpwm),
    String(rec.lpwm),
    b2i(rec.humidifier),
    b2i(rec.door_open),
    b2i(rec.pwr_12v),
    rec.prev_hash,
  ].join("|");
}

export function sha256Hex(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex").toLowerCase();
}

export function computeRecordHash(rec) {
  return sha256Hex(buildCanonicalString(rec));
}

/**
 * Verifies an array of consecutive records against previous hash & self hash.
 */
export function verifyRecordChain(records, expectedInitialPrevHash = GENESIS_HASH) {
  let prevHash = expectedInitialPrevHash;
  let expectedSeq = records.length > 0 ? records[0].seq : 1;

  for (const rec of records) {
    if (rec.seq !== expectedSeq) {
      return {
        valid: false,
        failed_seq: rec.seq,
        expected_seq: expectedSeq,
        reason: `SEQUENCE_GAP_AT_${expectedSeq}`,
      };
    }
    if (rec.prev_hash !== prevHash) {
      return {
        valid: false,
        failed_seq: rec.seq,
        reason: `PREV_HASH_MISMATCH_AT_SEQ_${rec.seq}`,
      };
    }
    const recomputed = computeRecordHash(rec);
    if (recomputed !== rec.hash) {
      return {
        valid: false,
        failed_seq: rec.seq,
        reason: `HASH_MISMATCH_AT_SEQ_${rec.seq}`,
        expected_hash: recomputed,
        actual_hash: rec.hash,
      };
    }
    prevHash = rec.hash;
    expectedSeq += 1;
  }

  return {
    valid: true,
    checked_count: records.length,
    tip_hash: prevHash,
  };
}
