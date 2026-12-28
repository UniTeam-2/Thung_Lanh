import net from "node:net";
import Aedes from "aedes";
import mqtt from "mqtt";

/**
 * Checks if a TCP port on a host is currently accepting connections.
 */
function isPortOpen(port, host = "127.0.0.1", timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

/**
 * Starts an embedded MQTT v3.1.1 broker (Aedes) if requested or if localhost:1883 has no broker running.
 */
export async function ensureLocalBrokerIfNeeded(mqttUrl, mode = "auto") {
  if (mode === "never") return null;

  let parsed;
  try {
    parsed = new URL(mqttUrl);
  } catch {
    return null;
  }

  const isLocal =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "0.0.0.0";
  const port = Number(parsed.port || 1883);

  if (!isLocal && mode !== "always") {
    return null;
  }

  const alreadyRunning = await isPortOpen(port, "127.0.0.1");
  if (alreadyRunning) {
    return { embedded: false, port, note: `Connected to existing MQTT broker on port ${port}` };
  }

  const aedes = new Aedes();
  const server = net.createServer(aedes.handle);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", resolve);
  });

  return {
    embedded: true,
    port,
    aedes,
    server,
    close: () =>
      new Promise((resolve) => {
        server.close(() => aedes.close(resolve));
      }),
  };
}

/**
 * Manages ESP32-S3 MQTT topics, LWT, /cmd handling, and /sync store-and-forward batches.
 */
export class SimMqttBridge {
  constructor({ mqttUrl, boxId, engine, storage, fwVersion = "1.0.0-sim", onPacketLog }) {
    this.mqttUrl = mqttUrl;
    this.boxId = boxId;
    this.engine = engine;
    this.storage = storage;
    this.fwVersion = fwVersion;
    this.onPacketLog = onPacketLog || (() => {});

    this.baseTopic = `coldchain/v1/${boxId}`;
    this.topics = {
      telemetry: `${this.baseTopic}/telemetry`,
      event: `${this.baseTopic}/event`,
      sync: `${this.baseTopic}/sync`,
      syncAck: `${this.baseTopic}/sync_ack`,
      cmd: `${this.baseTopic}/cmd`,
      cmdAck: `${this.baseTopic}/cmd_ack`,
      status: `${this.baseTopic}/status`,
    };

    this.client = null;
    this.netEnabled = true; // Simulated Wi-Fi switch (`net online` / `net offline`)
    this.connected = false;
    this.mockBackendSyncAck = false; // Optional standalone self-ack when Backend isn't running yet
    this.inflightSyncBatch = null;
    this.syncTimer = null;
  }

  connect() {
    if (!this.netEnabled) return;
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }

    const lwtPayload = JSON.stringify({
      box_id: this.boxId,
      online: false,
    });

    this.client = mqtt.connect(this.mqttUrl, {
      clientId: `${this.boxId}_sim_${Math.random().toString(16).slice(2, 7)}`,
      keepalive: 15,
      reconnectPeriod: 2000,
      will: {
        topic: this.topics.status,
        payload: lwtPayload,
        qos: 1,
        retain: true,
      },
    });

    this.client.on("connect", () => {
      this.connected = true;
      this.client.subscribe([this.topics.cmd, this.topics.syncAck], { qos: 1 });
      this.publishOnlineStatus();
      this._startSyncWorker();
    });

    this.client.on("close", () => {
      this.connected = false;
      this.inflightSyncBatch = null;
    });

    this.client.on("error", () => {
      this.connected = false;
    });

    this.client.on("message", (topic, payloadBuf) => {
      const raw = payloadBuf.toString("utf8");
      try {
        const msg = JSON.parse(raw);
        this._logPacket("IN", topic, msg);
        if (topic === this.topics.cmd) {
          this._handleCommand(msg);
        } else if (topic === this.topics.syncAck) {
          this._handleSyncAck(msg);
        }
      } catch (err) {
        this._logPacket("ERR", topic, { error: err.message, raw });
      }
    });
  }

  setNetOnline(online) {
    if (this.netEnabled === online) return;
    this.netEnabled = online;
    if (!online) {
      this._stopSyncWorker();
      this.connected = false;
      this.inflightSyncBatch = null;
      if (this.client) {
        // Force socket close without DISCONNECT packet so Broker fires LWT {"online": false}!
        if (this.client.stream) {
          this.client.stream.destroy();
        }
        this.client.end(true);
        this.client = null;
      }
      this._logPacket("SYS", "wifi", { net_online: false, note: "Simulated Wi-Fi lost (LWT triggered)" });
    } else {
      this._logPacket("SYS", "wifi", { net_online: true, note: "Simulated Wi-Fi restored" });
      this.connect();
    }
  }

  publishOnlineStatus() {
    if (!this.connected || !this.client) return;
    const statusMsg = {
      box_id: this.boxId,
      online: true,
      ts: this.engine.simClockUnix,
      fw_version: this.fwVersion,
      ip: "127.0.0.1",
      rssi: -52,
      last_seq: this.storage.lastSeq,
      last_hash: this.storage.lastHash,
    };
    this._publish(this.topics.status, statusMsg, { qos: 1, retain: true });
  }

  /**
   * Handles newly generated records from ColdBoxEngine:
   * - If connected AND no offline backlog exists (synced_seq === rec.seq - 1), publishes live
   *   and advances synced_seq immediately (matching 02_MQTT_HASH_SPEC.md sequence diagram).
   * - Otherwise leaves records safely in LittleFS segments for ordered /sync batch replay.
   */
  handleNewRecords(records) {
    for (const rec of records) {
      const hasBacklog = this.storage.nvs.synced_seq < rec.seq - 1;
      if (this.connected && this.netEnabled && !hasBacklog) {
        const topic = rec.msg_type === "EVENT" ? this.topics.event : this.topics.telemetry;
        const qos = rec.msg_type === "EVENT" ? 1 : 0;
        this._publish(topic, rec, { qos, retain: false });
        this.storage.markSyncedUpTo(rec.seq);
      } else if (this.connected && this.netEnabled && rec.msg_type === "EVENT") {
        // Still push urgent EVENT live while keeping seq queued for /sync confirmation
        this._publish(this.topics.event, rec, { qos: 1, retain: false });
      }
    }
  }

  _startSyncWorker() {
    this._stopSyncWorker();
    this.syncTimer = setInterval(() => this._pumpSyncBatch(), 800);
  }

  _stopSyncWorker() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  _pumpSyncBatch() {
    if (!this.connected || !this.netEnabled || !this.client) return;

    // Timeout inflight batch after 3.5s so it retries automatically when Backend boots up
    if (this.inflightSyncBatch && Date.now() - this.inflightSyncBatch.sentAt < 3500) {
      return;
    }

    const batchRecords = this.storage.readUnsyncedBatch(this.storage.nvs.synced_seq, 10);
    if (batchRecords.length === 0) {
      this.inflightSyncBatch = null;
      return;
    }

    const fromSeq = batchRecords[0].seq;
    const toSeq = batchRecords[batchRecords.length - 1].seq;
    const batchId = `SYNC_${fromSeq}_${toSeq}`;
    const syncMsg = {
      box_id: this.boxId,
      msg_type: "SYNC",
      batch_id: batchId,
      from_seq: fromSeq,
      to_seq: toSeq,
      records: batchRecords,
    };

    this.inflightSyncBatch = { batchId, toSeq, sentAt: Date.now() };
    this._publish(this.topics.sync, syncMsg, { qos: 1, retain: false });

    if (this.mockBackendSyncAck) {
      setTimeout(() => {
        this._handleSyncAck({
          box_id: this.boxId,
          batch_id: batchId,
          ack_seq: toSeq,
          status: "OK",
        });
      }, 120);
    }
  }

  _handleSyncAck(msg) {
    if (msg.box_id !== this.boxId || msg.status !== "OK") return;
    if (typeof msg.ack_seq === "number") {
      this.storage.markSyncedUpTo(msg.ack_seq);
      if (this.inflightSyncBatch && msg.ack_seq >= this.inflightSyncBatch.toSeq) {
        this.inflightSyncBatch = null;
        // Immediately pump next batch if backlog remains
        setImmediate(() => this._pumpSyncBatch());
      }
    }
  }

  _handleCommand(cmd) {
    if (cmd.box_id && cmd.box_id !== this.boxId) return;
    const cmdId = cmd.cmd_id || `CMD_${Date.now()}`;

    if (cmd.action === "SET_CONFIG") {
      const res = this.engine.applyConfigUpdate(cmd.payload || {}, "WEB_CMD");
      if (res.eventRecord) {
        this.handleNewRecords([res.eventRecord]);
      }
      const ack = {
        cmd_id: cmdId,
        box_id: this.boxId,
        ts: this.engine.simClockUnix,
        result: res.result,
        applied: res.applied,
        message: res.message,
      };
      this._publish(this.topics.cmdAck, ack, { qos: 1, retain: false });
    } else if (cmd.action === "REQUEST_STATUS") {
      this.publishOnlineStatus();
      this._publish(
        this.topics.cmdAck,
        {
          cmd_id: cmdId,
          box_id: this.boxId,
          ts: this.engine.simClockUnix,
          result: "ACCEPTED",
          applied: {
            t_set: this.engine.config.t_set,
            rh_set: this.engine.config.rh_set,
            mode: this.engine.config.mode,
          },
          message: "Status published",
        },
        { qos: 1, retain: false }
      );
    } else if (cmd.action === "CLEAR_FAULT") {
      const ev = this.engine.clearFaultCommand();
      if (ev) this.handleNewRecords([ev]);
      this._publish(
        this.topics.cmdAck,
        {
          cmd_id: cmdId,
          box_id: this.boxId,
          ts: this.engine.simClockUnix,
          result: this.engine.state === "FAULT_FAILSAFE" ? "REJECTED" : "ACCEPTED",
          applied: {
            t_set: this.engine.config.t_set,
            rh_set: this.engine.config.rh_set,
            mode: this.engine.config.mode,
          },
          message:
            this.engine.state === "FAULT_FAILSAFE"
              ? "Fault condition still active (check T_hot <= 50°C)"
              : "Fault cleared",
        },
        { qos: 1, retain: false }
      );
    }
  }

  _publish(topic, obj, opts) {
    if (!this.client || !this.connected) return;
    this.client.publish(topic, JSON.stringify(obj), opts);
    this._logPacket("OUT", topic, obj);
  }

  _logPacket(dir, topic, payload) {
    this.onPacketLog({
      time: new Date().toISOString(),
      dir,
      topic,
      payload,
    });
  }

  close() {
    this._stopSyncWorker();
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }
  }
}
