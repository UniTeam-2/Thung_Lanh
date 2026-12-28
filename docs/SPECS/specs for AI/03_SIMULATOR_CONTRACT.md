# AI CODING CONTEXT — COLDBOX SIMULATOR CONTRACT

- **Spec-Ref:** `00_SYSTEM_SPEC.md v1.0.0`
- **Human-Spec-Ref:** `specs for human/04_SIMULATION_TEST_SPEC.md`
- **Protocol-Ref:** `specs for AI/02_MQTT_SCHEMA_AND_HASH.md`
- **Purpose:** Drop-in software twin of `ESP32-S3` (`BOX_N32_01`) so Backend, Blockchain, and Frontend teams can develop and run E2E tests without physical hardware.

---

## 1. Runtime & CLI Interface (`MUST`)

- Language: Node.js/TypeScript or Python 3.11+ (single folder `simulator/` or `app_web/simulator/`).
- Startup flags / env vars:
  - `MQTT_URL` (default `mqtt://localhost:1883`)
  - `BOX_ID` (default `BOX_N32_01`)
  - `TIME_WARP` (`1`, `5`, or `10` — scales simulation tick speed; e.g. `TIME_WARP=10` runs `1.0s` physics step every `100ms` real wall time)
  - `STATE_DIR` (default `./.sim_storage/BOX_N32_01` — persists `nvs.json` and `seg_XXXXX.jsonl` exactly like `LittleFS` across restarts)
  - `SCENARIO` (`SCEN_01` .. `SCEN_08`, optional auto-runner)

### Interactive CLI / HTTP Control Commands (for fault injection during live dev)
Simulator `MUST` accept stdin commands (or optional local control port `http://localhost:4099/sim`):
- `door open` | `door close`
- `power off` | `power on` *(toggles `pwr_12v`)*
- `fault sht30 on|off`
- `fault ds18b20 on|off`
- `fault fan on|off` *(disables hot-side fan cooling -> drives `t_hot >= 65.0°C`)*
- `net offline` | `net online` *(disconnects MQTT client while continuing local JSONL hash-chain logging; triggers `/sync` batches on `net online`)*
- `qr` *(prints current TFT QR URL `{BASE_WEB_URL}/qr?box={box_id}&seq={seq}&h={hash.slice(0,16)}` to console)*
- `scenario <SCEN_01..SCEN_08>`

---

## 2. Discrete Physics Step (`dt = 1.0s` simulated time)

Use these exact difference equations so PID/Hysteresis graphs look realistic and match `6–8L` Peltier box dynamics:

```python
# Constants
T_AMB = 29.0          # Ambient temperature (°C)
RH_AMB = 72.0         # Ambient relative humidity (%)
TAU_HOT = 25.0        # Hot heatsink thermal time constant (s)
TAU_BOX = 180.0       # Insulated 6-8L chamber time constant (s)

# 1. Hot-side heatsink temperature (t_hot)
duty = rpwm / 255.0
fan_eff = 0.0 if fault_hot_fan else 1.0
target_hot = T_AMB + (23.0 * duty) if fan_eff > 0 else T_AMB + (52.0 * duty)
t_hot += (dt / TAU_HOT) * (target_hot - t_hot)

# 2. Chamber temperature (t_box)
cop_factor = max(0.25, 1.0 - max(0.0, t_hot - 45.0) * 0.025)
q_cool = 21.5 * duty * cop_factor
k_leak = 1.0 + (5.0 if door_open else 0.0)
d_t_box = (dt / TAU_BOX) * (-q_cool + k_leak * (T_AMB - t_box))
t_box_next = t_box + d_t_box + random.uniform(-0.02, 0.02)

# 3. Chamber humidity (rh_box) with thermo-hygrometric cross-coupling
# Cooling air increases relative humidity (~ -1.4 %RH per +1°C change)
d_rh_coupling = -1.4 * (t_box_next - t_box)
d_rh_hum = (1.15 if humidifier else 0.0) * dt
d_rh_cond = -0.04 * max(0.0, rh_box - 76.0) * dt
d_rh_door = (0.08 * (RH_AMB - rh_box) * dt) if door_open else 0.0
rh_box = min(99.0, max(20.0, rh_box + d_rh_coupling + d_rh_hum + d_rh_cond + d_rh_door))
t_box = t_box_next
```

---

## 3. Control, State Machine & Protocol Parity (`MUST`)

The simulator `MUST` run the **exact same logic** specified in `01_FIRMWARE_CONTEXT.md` and `02_MQTT_SCHEMA_AND_HASH.md`:
1. Evaluate priority state machine (`FAULT_FAILSAFE > UPS_BATTERY_MODE > DOOR_OPEN_HOLD > NORMAL_CONTROL`).
2. Run `HYSTERESIS` or `PID` + `Burst Humidifier (3s ON / 7s OFF)` + `85.0%` dew-point lock.
3. Persist every generated record (`seq`, `prev_hash`, `hash`) to local `.jsonl` before publishing.
4. Handle `/cmd` (`SET_CONFIG`, `REQUEST_STATUS`, `CLEAR_FAULT`), clamp `t_set` to `[2.0, 25.0]` and `rh_set` to `[40.0, 80.0]`, emit `/cmd_ack` and an `EVENT` (`event_name: "CONFIG_CHANGED"`, `cmd_src: "WEB_CMD"`).
5. Publish LWT on `/status` (`{"box_id":"BOX_N32_01","online":false}`).

---

## 4. Automated 8-Scenario Script Definitions

- `SCEN_01`: Normal cooling `29°C -> 15°C` in `PID`, then switch to `HYSTERESIS`.
- `SCEN_02`: At `t = 10s`, open door for `35s` (triggers `DOOR_OPEN_HOLD` at `3s`, `DOOR_OPEN_TOO_LONG` at `10s`, PWM cap at `30s`), then close door.
- `SCEN_03`: At `t = 10s`, cut `12V` power for `30s` (`UPS_BATTERY_MODE`, `POWER_LOSS_12V`, `10s` telemetry interval), then restore `12V`.
- `SCEN_04`: Inject `SHT30` fault for `8s` -> verify `ERR_SHT30_LOST`, `t_box = -999.00`, `rpwm = 0`.
- `SCEN_05`: Inject `DS18B20` fault for `8s` -> verify `ERR_DS18B20_LOST`, `t_hot = -127.00`, `rpwm = 0`.
- `SCEN_06`: Inject hot-fan failure until `t_hot >= 65.0°C` -> verify `ERR_HOT_OVERHEAT` latch until `t_hot <= 50.0°C`.
- `SCEN_07`: Go `net offline` for `20` records (open/close door at record `+5`), then `net online` -> verify `/sync` batches replay all `20` records and receive `/sync_ack`.
- `SCEN_08`: Produce `65` valid records (triggering `>= 2` Blockchain batch anchors), then call Backend `POST /api/v1/debug/tamper` on `seq = 25` and assert `GET /api/v1/boxes/BOX_N32_01/verify` returns `verified: false, first_tampered_seq: 25`.
