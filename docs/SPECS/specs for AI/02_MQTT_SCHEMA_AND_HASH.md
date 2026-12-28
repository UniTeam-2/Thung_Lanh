# AI CODING CONTEXT — MQTT SCHEMA & SHA-256 HASH CHAIN CONTRACT

- **Spec-Ref:** `00_SYSTEM_SPEC.md v1.0.0`
- **Human-Spec-Ref:** `specs for human/02_MQTT_HASH_SPEC.md`
- **Applies To:** ESP32-S3 Firmware (C++), Simulator (Python/Node.js), Backend Ingest & Verifier (Node.js/TypeScript or Python)

---

## 1. Canonical String & `SHA-256` Hash Chain Specification (`CRITICAL`)

Every generated `TELEMETRY` or `EVENT` record `MUST` compute `hash = lowercase_hex(SHA256(utf8(canonical_string)))`.

### 1.1. Constants & Formatting Rules (`MUST` match across C++, JS/TS, Python)
1. **`GENESIS_HASH`** (`prev_hash` when `seq == 1`):
   `"0000000000000000000000000000000000000000000000000000000000000000"` (`64` `'0'` chars).
2. **Float Normalization (`fmt2`):**
   - If `SHT30` failed (`NaN`), set `t_box = -999.00`, `rh_box = -999.00`.
   - If `DS18B20` failed, set `t_hot = -127.00`.
   - Negative-zero guard: `if (Math.abs(v) < 0.005) v = 0.0;` -> `MUST` output `"0.00"`, `MUST NOT` output `"-0.00"`.
   - Fixed 2 decimals using `.` decimal separator (`snprintf("%.2f")`, `v.toFixed(2)`, `f"{v:.2f}"`).
3. **Boolean Encoding (`b2i`):** `true -> "1"`, `false -> "0"`.
4. **`msg_type` Preservation:** Only `"TELEMETRY"` or `"EVENT"` is allowed inside the canonical string. When replaying offline records inside a `/sync` batch, each record `MUST` keep its original `msg_type`, `seq`, `prev_hash`, and `hash`.

### 1.2. Exact 19-Field Pipe-Delimited Canonical Template
No spaces, no trailing newline:
```text
{box_id}|{seq}|{ts}|{b2i(ts_synced)}|{msg_type}|{state}|{mode}|{alarm_code}|{fmt2(t_box)}|{fmt2(rh_box)}|{fmt2(t_hot)}|{fmt2(t_set)}|{fmt2(rh_set)}|{rpwm}|{lpwm}|{b2i(humidifier)}|{b2i(door_open)}|{b2i(pwr_12v)}|{prev_hash}
```

### 1.3. Mandatory Unit-Test Golden Vectors
All implementations `MUST` pass both test vectors before integration:

- **Vector 1 (`seq = 1`):**
  - Input string:
    `BOX_N32_01|1|1798368000|1|TELEMETRY|NORMAL_CONTROL|PID|NONE|15.25|64.80|42.10|15.00|65.00|180|0|0|0|1|0000000000000000000000000000000000000000000000000000000000000000`
  - Expected `hash`:
    `f1e5529b65fa6b0f39bf5469922cc5930d06820494d7080c988204ce18645bb0`

- **Vector 2 (`seq = 2`, chained to Vector 1):**
  - Input string:
    `BOX_N32_01|2|1798368002|1|EVENT|DOOR_OPEN_HOLD|PID|NONE|15.40|65.10|42.30|15.00|65.00|180|0|0|1|1|f1e5529b65fa6b0f39bf5469922cc5930d06820494d7080c988204ce18645bb0`
  - Expected `hash`:
    `3e04bef7cbb068047e23c2735c5a0b81f1de134f84fafab2a1391a74ea93c560`

---

## 2. MQTT Topic Contract (`coldchain/v1/{box_id}/...`)

| Topic Suffix | Publisher -> Subscriber | QoS | Retain | Payload Type |
| :--- | :--- | :-: | :-: | :--- |
| `/telemetry` | Device -> Backend | `0` or `1` | `false` | `TelemetryRecord` (`2s` on 12V, `10s` on UPS) |
| `/event` | Device -> Backend | `1` | `false` | `EventRecord` (immediate on transition) |
| `/sync` | Device -> Backend | `1` | `false` | `SyncBatchMessage` (`1..10` records per batch) |
| `/sync_ack` | Backend -> Device | `1` | `false` | `SyncAckMessage` |
| `/cmd` | Backend -> Device | `1` | `false` | `CommandMessage` |
| `/cmd_ack` | Device -> Backend | `1` | `false` | `CommandAckMessage` |
| `/status` | Device -> Backend (+LWT) | `1` | `true` | `StatusMessage` |

---

## 3. Strict TypeScript Payload Schemas

```typescript
export type SystemState =
  | "INIT"
  | "NORMAL_CONTROL"
  | "DOOR_OPEN_HOLD"
  | "UPS_BATTERY_MODE"
  | "FAULT_FAILSAFE";

export type ControlMode = "HYSTERESIS" | "PID";
export type CommandSource = "LOCAL_BTN" | "WEB_CMD" | "SYSTEM_FAILSAFE";

export type AlarmCode =
  | "NONE"
  | "DOOR_OPEN_TOO_LONG"
  | "TEMP_OUT_OF_RANGE"
  | "HUM_OUT_OF_RANGE"
  | "POWER_LOSS_12V"
  | "ERR_SHT30_LOST"
  | "ERR_DS18B20_LOST"
  | "ERR_HOT_OVERHEAT";

export type EventName =
  | "DOOR_OPEN"
  | "DOOR_CLOSE"
  | "POWER_LOSS"
  | "POWER_RESTORED"
  | "FAULT_TRIGGERED"
  | "FAULT_CLEARED"
  | "CONFIG_CHANGED";

export interface BaseHashRecord {
  box_id: string;        // e.g. "BOX_N32_01"
  seq: number;           // uint32 >= 1, strictly monotonic (+1)
  ts: number;            // uint64 Unix seconds UTC (or uptime if ts_synced == false)
  ts_synced: boolean;
  msg_type: "TELEMETRY" | "EVENT";
  state: SystemState;
  mode: ControlMode;
  alarm_code: AlarmCode;
  t_box: number;         // °C, 2 decimals (-999.00 on SHT30 fault)
  rh_box: number;        // %RH, 2 decimals (-999.00 on SHT30 fault)
  t_hot: number;         // °C, 2 decimals (-127.00 on DS18B20 fault)
  t_set: number;         // [2.00, 25.00]
  rh_set: number;        // [40.00, 80.00]
  rpwm: number;          // integer 0..255
  lpwm: number;          // integer 0..255 (invariant: !(rpwm > 0 && lpwm > 0))
  humidifier: boolean;
  door_open: boolean;
  pwr_12v: boolean;
  prev_hash: string;     // 64 lowercase hex
  hash: string;          // 64 lowercase hex
}

export interface TelemetryRecord extends BaseHashRecord {
  msg_type: "TELEMETRY";
}

export interface EventRecord extends BaseHashRecord {
  msg_type: "EVENT";
  event_name: EventName;
  cmd_src?: CommandSource;
}

export interface SyncBatchMessage {
  box_id: string;
  msg_type: "SYNC";
  batch_id: string;      // e.g. "SYNC_105_114"
  from_seq: number;
  to_seq: number;
  records: Array<TelemetryRecord | EventRecord>; // max length = 10
}

export interface SyncAckMessage {
  box_id: string;
  batch_id: string;
  ack_seq: number;
  status: "OK" | "ERROR";
}

export interface CommandMessage {
  cmd_id: string;
  box_id: string;
  ts: number;
  action: "SET_CONFIG" | "REQUEST_STATUS" | "CLEAR_FAULT";
  cmd_src: "WEB_CMD";
  payload?: {
    t_set?: number;
    rh_set?: number;
    mode?: ControlMode;
  };
}

export interface CommandAckMessage {
  cmd_id: string;
  box_id: string;
  ts: number;
  result: "ACCEPTED" | "CLAMPED" | "REJECTED";
  applied: {
    t_set: number;
    rh_set: number;
    mode: ControlMode;
  };
  message?: string;
}

export interface StatusMessage {
  box_id: string;
  online: boolean;
  ts?: number;
  fw_version?: string;
  ip?: string;
  rssi?: number;
  last_seq?: number;
  last_hash?: string;
}
```
