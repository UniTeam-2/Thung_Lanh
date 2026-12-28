import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import mqtt from "mqtt";

import { ColdBoxEngine } from "../src/engine.js";
import {
  buildCanonicalString,
  computeRecordHash,
  fmt2,
  GENESIS_HASH,
  verifyRecordChain,
} from "../src/hash.js";
import { ensureLocalBrokerIfNeeded, SimMqttBridge } from "../src/mqtt_bridge.js";
import { SimStorage } from "../src/storage.js";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "coldbox-sim-test-"));
}

test("1. Canonical SHA-256 matches both Golden Test Vectors & negative-zero guard", () => {
  assert.equal(fmt2(-0.001), "0.00");
  assert.equal(fmt2(0), "0.00");
  assert.equal(fmt2(15.25), "15.25");

  const rec1 = {
    box_id: "BOX_N32_01",
    seq: 1,
    ts: 1798368000,
    ts_synced: true,
    msg_type: "TELEMETRY",
    state: "NORMAL_CONTROL",
    mode: "PID",
    alarm_code: "NONE",
    t_box: 15.25,
    rh_box: 64.8,
    t_hot: 42.1,
    t_set: 15.0,
    rh_set: 65.0,
    rpwm: 180,
    lpwm: 0,
    humidifier: false,
    door_open: false,
    pwr_12v: true,
    prev_hash: GENESIS_HASH,
  };

  const s1 = buildCanonicalString(rec1);
  assert.equal(
    s1,
    "BOX_N32_01|1|1798368000|1|TELEMETRY|NORMAL_CONTROL|PID|NONE|15.25|64.80|42.10|15.00|65.00|180|0|0|0|1|0000000000000000000000000000000000000000000000000000000000000000"
  );
  const h1 = computeRecordHash(rec1);
  assert.equal(h1, "f1e5529b65fa6b0f39bf5469922cc5930d06820494d7080c988204ce18645bb0");

  const rec2 = {
    box_id: "BOX_N32_01",
    seq: 2,
    ts: 1798368002,
    ts_synced: true,
    msg_type: "EVENT",
    event_name: "DOOR_OPEN",
    state: "DOOR_OPEN_HOLD",
    mode: "PID",
    alarm_code: "NONE",
    t_box: 15.4,
    rh_box: 65.1,
    t_hot: 42.3,
    t_set: 15.0,
    rh_set: 65.0,
    rpwm: 180,
    lpwm: 0,
    humidifier: false,
    door_open: true,
    pwr_12v: true,
    prev_hash: h1,
  };

  const h2 = computeRecordHash(rec2);
  assert.equal(h2, "3e04bef7cbb068047e23c2735c5a0b81f1de134f84fafab2a1391a74ea93c560");
});

test("2. LittleFS storage recovers cleanly from brownout truncated JSONL line & detects tamper", () => {
  const dir = makeTempDir();
  try {
    const storage1 = new SimStorage(dir);
    storage1.init();
    const engine1 = new ColdBoxEngine({ boxId: "BOX_N32_01", storage: storage1 });

    for (let i = 0; i < 6; i++) {
      engine1.stepOneSecond(() => 0);
    }
    const seqBeforeCrash = storage1.lastSeq;
    const hashBeforeCrash = storage1.lastHash;
    assert.ok(seqBeforeCrash >= 3);

    // Simulate sudden power cut mid-write on LittleFS segment file
    const segFile = path.join(dir, "logs", "seg_00001.jsonl");
    fs.appendFileSync(segFile, '{"box_id":"BOX_N32_01","seq":999,"corrupt_half_line', "utf8");

    // Reboot storage
    const storage2 = new SimStorage(dir);
    storage2.init();
    assert.equal(storage2.discardedCorruptLines, 1);
    assert.equal(storage2.lastSeq, seqBeforeCrash);
    assert.equal(storage2.lastHash, hashBeforeCrash);

    // Next record chains seamlessly
    const engine2 = new ColdBoxEngine({ boxId: "BOX_N32_01", storage: storage2 });
    engine2.stepOneSecond(() => 0);
    engine2.stepOneSecond(() => 0);

    const all = storage2.readAllRecords();
    const cleanVerify = verifyRecordChain(all);
    assert.equal(cleanVerify.valid, true);

    // Tamper with record #2 t_box and verify cryptographic detection
    all[1].t_box = 2.22;
    const tamperedVerify = verifyRecordChain(all);
    assert.equal(tamperedVerify.valid, false);
    assert.equal(tamperedVerify.failed_seq, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("3. Priority State Machine: Door Hold, UPS 10s cadence, Sensor Sentinels & Overheat Latch", () => {
  const dir = makeTempDir();
  try {
    const storage = new SimStorage(dir);
    storage.init();
    const engine = new ColdBoxEngine({ boxId: "BOX_N32_01", storage });

    // Normal PID pull-down runs cooling RPWM > 0, LPWM == 0
    for (let i = 0; i < 6; i++) engine.stepOneSecond(() => 0);
    assert.equal(engine.state, "NORMAL_CONTROL");
    assert.ok(engine.rpwm > 0);
    assert.equal(engine.lpwm, 0);

    // Open door > 32s -> DOOR_OPEN_HOLD + DOOR_OPEN_TOO_LONG + RPWM <= 80
    engine.setDoorOpen(true);
    for (let i = 0; i < 32; i++) engine.stepOneSecond(() => 0);
    assert.equal(engine.state, "DOOR_OPEN_HOLD");
    assert.equal(engine.alarmCode, "DOOR_OPEN_TOO_LONG");
    assert.equal(engine.humidifier, false);
    assert.ok(engine.rpwm <= 80);
    engine.setDoorOpen(false);
    engine.stepOneSecond(() => 0);
    assert.equal(engine.state, "NORMAL_CONTROL");

    // Cut 12V -> UPS_BATTERY_MODE, RPWM=0, telemetry stretches to 10s
    engine.setPower12v(false);
    let telemetryCount = 0;
    for (let i = 0; i < 20; i++) {
      const recs = engine.stepOneSecond(() => 0);
      telemetryCount += recs.filter((r) => r.msg_type === "TELEMETRY").length;
      assert.equal(engine.rpwm, 0);
    }
    assert.equal(engine.state, "UPS_BATTERY_MODE");
    assert.equal(engine.alarmCode, "POWER_LOSS_12V");
    assert.equal(telemetryCount, 2); // 20s / 10s = 2 telemetry packets
    engine.setPower12v(true);
    for (let i = 0; i < 3; i++) engine.stepOneSecond(() => 0);
    assert.equal(engine.state, "NORMAL_CONTROL");

    // SHT30 fault >= 3 cycles -> FAULT_FAILSAFE + sentinel -999.00
    engine.faultSht30 = true;
    for (let i = 0; i < 3; i++) engine.stepOneSecond(() => 0);
    assert.equal(engine.state, "FAULT_FAILSAFE");
    assert.equal(engine.alarmCode, "ERR_SHT30_LOST");
    assert.equal(engine.currentMeasuredTBox(), -999.0);
    assert.equal(engine.rpwm, 0);

    // Recover SHT30 requires 5 consecutive valid cycles
    engine.faultSht30 = false;
    for (let i = 0; i < 5; i++) engine.stepOneSecond(() => 0);
    assert.equal(engine.state, "NORMAL_CONTROL");

    // Hot fan fault -> overheat >= 65°C latch until <= 50°C
    engine.applyConfigUpdate({ t_set: 5.0, mode: "PID" }, "LOCAL_BTN");
    engine.faultHotFan = true;
    for (let i = 0; i < 55; i++) {
      engine.stepOneSecond(() => 0);
      if (engine.state === "FAULT_FAILSAFE") break;
    }
    assert.equal(engine.state, "FAULT_FAILSAFE");
    assert.equal(engine.alarmCode, "ERR_HOT_OVERHEAT");
    assert.equal(engine.rpwm, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("4. End-to-End MQTT: Live Telemetry, 2-way CMD Clamping, Offline Buffer & /sync -> /sync_ack", async () => {
  const dir = makeTempDir();
  const port = 18830 + Math.floor(Math.random() * 500);
  const mqttUrl = `mqtt://127.0.0.1:${port}`;
  const boxId = "BOX_N32_01";

  const broker = await ensureLocalBrokerIfNeeded(mqttUrl, "always");
  const storage = new SimStorage(dir);
  storage.init();
  const engine = new ColdBoxEngine({ boxId, storage });
  const bridge = new SimMqttBridge({ mqttUrl, boxId, engine, storage });

  // Simulated Backend MQTT subscriber
  const backendClient = mqtt.connect(mqttUrl);
  const receivedSyncBatches = [];
  const receivedCmdAcks = [];

  await new Promise((resolve) => backendClient.once("connect", resolve));
  backendClient.subscribe(`coldchain/v1/${boxId}/#`, { qos: 1 });

  backendClient.on("message", (topic, buf) => {
    const msg = JSON.parse(buf.toString("utf8"));
    if (topic.endsWith("/sync")) {
      receivedSyncBatches.push(msg);
      backendClient.publish(
        `coldchain/v1/${boxId}/sync_ack`,
        JSON.stringify({
          box_id: boxId,
          batch_id: msg.batch_id,
          ack_seq: msg.to_seq,
          status: "OK",
        }),
        { qos: 1 }
      );
    } else if (topic.endsWith("/cmd_ack")) {
      receivedCmdAcks.push(msg);
    }
  });

  try {
    bridge.connect();
    await new Promise((r) => setTimeout(r, 250));

    // Send out-of-bounds CMD (t_set = 1.0 -> clamped to 2.0)
    backendClient.publish(
      `coldchain/v1/${boxId}/cmd`,
      JSON.stringify({
        cmd_id: "CMD_TEST_01",
        box_id: boxId,
        ts: 1798368100,
        action: "SET_CONFIG",
        cmd_src: "WEB_CMD",
        payload: { t_set: 1.0, rh_set: 65.0, mode: "HYSTERESIS" },
      }),
      { qos: 1 }
    );
    await new Promise((r) => setTimeout(r, 250));
    assert.equal(receivedCmdAcks.length, 1);
    assert.equal(receivedCmdAcks[0].result, "CLAMPED");
    assert.equal(receivedCmdAcks[0].applied.t_set, 2.0);

    // Go offline, generate > 12 records including a door open event
    bridge.setNetOnline(false);
    const doorEv = engine.setDoorOpen(true);
    if (doorEv) bridge.handleNewRecords([doorEv]);
    for (let i = 0; i < 24; i++) {
      bridge.handleNewRecords(engine.stepOneSecond(() => 0));
    }
    assert.ok(storage.lastSeq - storage.nvs.synced_seq >= 12);

    // Reconnect Wi-Fi -> automatically replays /sync batches of <= 10 records until synced_seq == lastSeq
    bridge.setNetOnline(true);
    await new Promise((r) => setTimeout(r, 1500));

    assert.ok(receivedSyncBatches.length >= 2);
    assert.ok(receivedSyncBatches[0].records.length <= 10);
    assert.equal(storage.nvs.synced_seq, storage.lastSeq);
  } finally {
    backendClient.end(true);
    bridge.close();
    if (broker?.close) await broker.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
