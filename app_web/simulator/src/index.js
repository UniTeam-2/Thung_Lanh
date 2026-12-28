import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { startControlServer } from "./control_server.js";
import { ColdBoxEngine } from "./engine.js";
import { verifyRecordChain } from "./hash.js";
import { ensureLocalBrokerIfNeeded, SimMqttBridge } from "./mqtt_bridge.js";
import { SCENARIOS } from "./scenarios.js";
import { SimStorage } from "./storage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseCliArgs(argv) {
  const opts = {};
  for (const arg of argv.slice(2)) {
    if (arg === "--embed-broker") opts.embedBroker = "always";
    else if (arg === "--no-embed-broker") opts.embedBroker = "never";
    else if (arg.startsWith("--time-warp=")) opts.timeWarp = Number(arg.split("=")[1]);
    else if (arg.startsWith("--scenario=")) opts.scenario = arg.split("=")[1];
    else if (arg.startsWith("--mqtt-url=")) opts.mqttUrl = arg.split("=")[1];
    else if (arg.startsWith("--box-id=")) opts.boxId = arg.split("=")[1];
    else if (arg.startsWith("--port=")) opts.simPort = Number(arg.split("=")[1]);
  }
  return opts;
}

export class SimulatorController {
  constructor(config) {
    this.config = config;
    this.timeWarp = [1, 5, 10].includes(config.timeWarp) ? config.timeWarp : 1;
    this.recentPackets = [];
    this.activeScenario = null;
    this.scenarioStartElapsed = 0;
    this.scenarioExecutedSteps = new Set();
    this.tickTimer = null;
    this.brokerInfo = null;

    this.storage = new SimStorage(config.stateDir);
    this.storage.init();

    this.engine = new ColdBoxEngine({
      boxId: config.boxId,
      webBaseUrl: config.webBaseUrl,
      storage: this.storage,
    });

    this.mqttBridge = new SimMqttBridge({
      mqttUrl: config.mqttUrl,
      boxId: config.boxId,
      engine: this.engine,
      storage: this.storage,
      onPacketLog: (entry) => {
        this.recentPackets.unshift(entry);
        if (this.recentPackets.length > 35) this.recentPackets.pop();
      },
    });
  }

  async start() {
    this.brokerInfo = await ensureLocalBrokerIfNeeded(
      this.config.mqttUrl,
      this.config.embedBrokerMode
    );
    this.mqttBridge.connect();
    this._scheduleLoop();

    if (this.config.initialScenario) {
      this.startScenario(this.config.initialScenario);
    }
  }

  _scheduleLoop() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    const intervalMs = Math.max(50, Math.round(1000 / this.timeWarp));
    this.tickTimer = setInterval(() => this._onTick(), intervalMs);
  }

  _onTick() {
    this._advanceScenarioIfActive();
    const records = this.engine.stepOneSecond();
    if (records.length > 0) {
      this.mqttBridge.handleNewRecords(records);
    }
  }

  setTimeWarp(factor) {
    const allowed = [1, 5, 10];
    const next = allowed.includes(Number(factor)) ? Number(factor) : 1;
    this.timeWarp = next;
    this._scheduleLoop();
    return `TIME_WARP = ${this.timeWarp}x (${Math.round(1000 / this.timeWarp)}ms/tick)`;
  }

  setDoor(isOpen) {
    const ev = this.engine.setDoorOpen(isOpen);
    if (ev) this.mqttBridge.handleNewRecords([ev]);
  }

  setPower12v(hasPower) {
    const ev = this.engine.setPower12v(hasPower);
    if (ev) this.mqttBridge.handleNewRecords([ev]);
  }

  setFault(type, active) {
    if (type === "sht30") this.engine.faultSht30 = active;
    else if (type === "ds18b20") this.engine.faultDs18b20 = active;
    else if (type === "fan") this.engine.faultHotFan = active;
    else throw new Error(`Unknown fault target: ${type}`);
  }

  clearAllFaults() {
    this.engine.faultSht30 = false;
    this.engine.faultDs18b20 = false;
    this.engine.faultHotFan = false;
    const ev = this.engine.clearFaultCommand();
    if (ev) this.mqttBridge.handleNewRecords([ev]);
  }

  setNetOnline(online) {
    this.mqttBridge.setNetOnline(online);
  }

  applyConfig(payload, src = "LOCAL_BTN") {
    const res = this.engine.applyConfigUpdate(payload, src);
    if (res.eventRecord) this.mqttBridge.handleNewRecords([res.eventRecord]);
    return res;
  }

  startScenario(id) {
    const key = String(id || "").toUpperCase();
    const scen = SCENARIOS[key];
    if (!scen) {
      throw new Error(`Unknown scenario '${id}'. Valid: ${Object.keys(SCENARIOS).join(", ")}`);
    }
    this.activeScenario = scen;
    this.scenarioStartElapsed = this.engine.simElapsedSec;
    this.scenarioExecutedSteps.clear();
    this._advanceScenarioIfActive();
    return `Started ${scen.id}: ${scen.name}`;
  }

  _advanceScenarioIfActive() {
    if (!this.activeScenario) return;
    const relSec = this.engine.simElapsedSec - this.scenarioStartElapsed;
    this.activeScenario.steps.forEach((step, idx) => {
      if (relSec >= step.atSec && !this.scenarioExecutedSteps.has(idx)) {
        this.scenarioExecutedSteps.add(idx);
        console.log(`\n[SCENARIO ${this.activeScenario.id} +${relSec}s] ${step.note}`);
        step.run(this);
      }
    });
    if (relSec >= this.activeScenario.durationSec) {
      console.log(`\n[SCENARIO ${this.activeScenario.id}] Hoàn thành kịch bản.`);
      this.activeScenario = null;
    }
  }

  async runTamperAuditCheck() {
    const backendUrl = this.config.backendUrl;
    const targetSeq = Math.max(2, Math.floor(this.storage.lastSeq / 2));

    // Try calling live Backend /debug/tamper + /verify if Backend is running
    try {
      const tamperRes = await fetch(`${backendUrl}/api/v1/debug/tamper`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ box_id: this.config.boxId, seq: targetSeq, fake_t_box: 4.99 }),
      });
      if (tamperRes.ok) {
        const verifyRes = await fetch(`${backendUrl}/api/v1/boxes/${this.config.boxId}/verify`);
        const report = await verifyRes.json();
        console.log(`[SCEN_08 Backend Audit] verified=${report.verified}, first_tampered_seq=${report.first_tampered_seq}`);
        return report;
      }
    } catch {
      // Backend not started yet -> run local cryptographic tamper check on cloned records
    }

    const records = this.storage.readAllRecords();
    const cleanAudit = verifyRecordChain(records);
    const cloned = structuredClone(records);
    if (cloned.length >= targetSeq) {
      cloned[targetSeq - 1].t_box = 4.99; // Simulate unauthorized DB edit
    }
    const tamperedAudit = verifyRecordChain(cloned);
    const summary = {
      mode: "LOCAL_CHAIN_AUDIT (Backend offline)",
      before_tamper: cleanAudit,
      injected_tamper_at_seq: targetSeq,
      after_tamper: tamperedAudit,
    };
    console.log("[SCEN_08 Local Audit]", JSON.stringify(summary));
    return summary;
  }

  async executeCommand(line) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "";
    const cmd = parts[0].toLowerCase();

    switch (cmd) {
      case "door": {
        const open = parts[1]?.toLowerCase() === "open";
        this.setDoor(open);
        return `Door -> ${open ? "OPEN" : "CLOSED"}`;
      }
      case "power": {
        const on = parts[1]?.toLowerCase() === "on";
        this.setPower12v(on);
        return `12V Power -> ${on ? "ON" : "OFF (UPS_BATTERY_MODE)"}`;
      }
      case "fault": {
        const target = parts[1]?.toLowerCase();
        const active = parts[2]?.toLowerCase() === "on";
        this.setFault(target, active);
        return `Fault ${target} -> ${active ? "ON" : "OFF"}`;
      }
      case "clear": {
        this.clearAllFaults();
        return "Cleared injected faults";
      }
      case "net": {
        const online = parts[1]?.toLowerCase() === "online";
        this.setNetOnline(online);
        return `Network MQTT -> ${online ? "ONLINE" : "OFFLINE"}`;
      }
      case "mock-ack": {
        const on = parts[1]?.toLowerCase() === "on";
        this.mqttBridge.mockBackendSyncAck = on;
        return `Standalone Mock /sync_ack -> ${on ? "ON" : "OFF"}`;
      }
      case "mode": {
        const arg = parts[1]?.toUpperCase();
        const nextMode =
          arg === "TOGGLE"
            ? this.engine.config.mode === "PID"
              ? "HYSTERESIS"
              : "PID"
            : arg;
        const res = this.applyConfig({ mode: nextMode }, "LOCAL_BTN");
        return `Mode -> ${res.applied.mode} (${res.result})`;
      }
      case "set": {
        const t_set = Number(parts[1]);
        const rh_set = parts[2] !== undefined ? Number(parts[2]) : undefined;
        const res = this.applyConfig({ t_set, rh_set }, "LOCAL_BTN");
        return `Setpoints -> T_set=${res.applied.t_set}°C, RH_set=${res.applied.rh_set}% (${res.result})`;
      }
      case "warp":
        return this.setTimeWarp(parts[1]);
      case "qr":
        return `TFT QR URL: ${this.engine.getQrUrl()}`;
      case "scenario":
        return this.startScenario(parts[1]);
      case "tamper-test":
        return JSON.stringify(await this.runTamperAuditCheck(), null, 2);
      case "reset":
        this.storage.resetAll();
        return "Reset NVS and LittleFS segments to seq=0";
      case "status":
        return JSON.stringify(this.getFullStatus(), null, 2);
      case "help":
        return [
          "Commands:",
          "  door open|close             - Mở / đóng nắp thùng",
          "  power off|on                - Rút / cắm nguồn 12V (chuyển UPS IP5306)",
          "  fault sht30|ds18b20|fan on|off - Tiêm lỗi cảm biến hoặc kẹt quạt nóng",
          "  clear fault                 - Xóa toàn bộ lỗi tiêm",
          "  net offline|online          - Ngắt / nối Wi-Fi MQTT để test LittleFS /sync",
          "  mock-ack on|off             - Tự trả /sync_ack khi test độc lập chưa bật Backend",
          "  mode pid|hysteresis|toggle  - Đổi chế độ điều khiển",
          "  set <t_set> [rh_set]        - Đặt ngưỡng nhiệt độ & độ ẩm",
          "  warp 1|5|10                 - Đổi tốc độ mô phỏng Time-Warp",
          "  qr                          - In đường dẫn mã QR hiện tại trên TFT",
          "  scenario SCEN_01..SCEN_08   - Chạy tự động 1 trong 8 kịch bản chuẩn",
          "  tamper-test                 - Kiểm chứng phát hiện sửa trộm chuỗi Hash",
          "  status | reset | help",
        ].join("\n");
      default:
        throw new Error(`Unknown command '${cmd}'. Type 'help' for list.`);
    }
  }

  getFullStatus() {
    return {
      time_warp: this.timeWarp,
      active_scenario: this.activeScenario ? this.activeScenario.id : null,
      mqtt: {
        url: this.config.mqttUrl,
        net_enabled: this.mqttBridge.netEnabled,
        connected: this.mqttBridge.connected,
        embedded_broker: Boolean(this.brokerInfo?.embedded),
        mock_sync_ack: this.mqttBridge.mockBackendSyncAck,
      },
      engine: this.engine.getSnapshot(),
    };
  }

  async stop() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.mqttBridge.close();
    if (this.brokerInfo?.close) {
      await this.brokerInfo.close();
    }
  }
}

async function main() {
  const cli = parseCliArgs(process.argv);
  const boxId = cli.boxId || process.env.BOX_ID || "BOX_N32_01";
  const mqttUrl = cli.mqttUrl || process.env.MQTT_URL || "mqtt://localhost:1883";
  const timeWarp = Number(cli.timeWarp || process.env.TIME_WARP || 1);
  const simPort = Number(cli.simPort || process.env.SIM_PORT || 4099);
  const webBaseUrl = process.env.WEB_BASE_URL || "http://localhost:5173";
  const backendUrl = process.env.BACKEND_URL || "http://localhost:3000";
  const stateDir =
    process.env.STATE_DIR || path.resolve(__dirname, "..", ".sim_storage", boxId);
  const embedBrokerMode =
    cli.embedBroker ||
    (process.env.EMBED_BROKER === "true"
      ? "always"
      : process.env.EMBED_BROKER === "false"
        ? "never"
        : "auto");

  const controller = new SimulatorController({
    boxId,
    mqttUrl,
    timeWarp,
    webBaseUrl,
    backendUrl,
    stateDir,
    embedBrokerMode,
    initialScenario: cli.scenario || process.env.SCENARIO || null,
  });

  await controller.start();
  const httpServer = await startControlServer({ port: simPort, controller });

  console.log("================================================================");
  console.log(` 🧊 ColdBox Simulator (${boxId}) — Spec v1.1.0 Ready!`);
  console.log(` • MQTT Broker : ${mqttUrl} (${controller.brokerInfo?.embedded ? "Embedded Aedes Broker started" : "External Broker"})`);
  console.log(` • Visual Twin : http://localhost:${simPort}`);
  console.log(` • LittleFS Dir: ${stateDir} (Recovered seq=#${controller.storage.lastSeq})`);
  console.log(` • Time-Warp   : ${controller.timeWarp}x | Type 'help' for interactive CLI`);
  console.log("================================================================");

  if (process.stdin.isTTY) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: "sim> ",
    });
    rl.prompt();
    rl.on("line", async (line) => {
      try {
        const out = await controller.executeCommand(line);
        if (out) console.log(out);
      } catch (err) {
        console.error(`[Error] ${err.message}`);
      }
      rl.prompt();
    });
  }

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("\nShutting down ColdBox Simulator...");
    await new Promise((resolve) => httpServer.close(() => resolve()));
    await controller.stop();
    setTimeout(() => process.exit(0), 150).unref();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((err) => {
    console.error("Simulator fatal error:", err);
    process.exit(1);
  });
}
