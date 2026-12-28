# AI CODING CONTEXT — FIRMWARE (`ESP32-S3-DevKitC-1 N16R8`)

- **Spec-Ref:** `00_SYSTEM_SPEC.md v1.0.0`
- **Human-Spec-Ref:** `specs for human/01_HARDWARE_CONTROL_SPEC.md`
- **Target MCU:** `ESP32-S3-DevKitC-1 N16R8` (`16MB Quad Flash`, `8MB Octal/OPI PSRAM`)
- **Framework:** PlatformIO / Arduino-ESP32 (`espressif32`, C++17)

---

## 1. Build & Partition Invariants (`MUST`)

- `board_build.arduino.memory_type = qio_opi` (16MB QIO Flash + 8MB OPI PSRAM).
- `MUST` enable `-DBOARD_HAS_PSRAM`.
- Partition table `MUST` allocate `>= 8MB` to `LittleFS` (`spiffs`/`littlefs` subtype) and preserve `nvs`.
- `MUST NOT` call `esp_deep_sleep_start()` or `esp_light_sleep_start()` (keeps load `>= 60mA` so UPS `IP5306` does not auto-shutdown).

---

## 2. Exact GPIO Pin Map & Forbidden Pins

### 2.1. Forbidden GPIOs (`MUST NOT USE`)
- `35, 36, 37`: Reserved internally for 8MB OPI PSRAM. Using any of these crashes/bricks runtime.
- `0, 3, 45, 46`: Strapping pins.
- `19, 20`: Native USB D-/D+.
- `43, 44`: UART0 TX/RX.

### 2.2. Assigned GPIO Constants (`pins.h`)
```cpp
#pragma once
#include <stdint.h>

constexpr uint8_t PIN_PWR_12V_SENSE = 1;   // INPUT: HIGH = 12V OK, LOW = 12V LOST (UPS mode)
constexpr uint8_t PIN_FAN_CTRL      = 2;   // OUTPUT (optional cold fan): HIGH = ON
constexpr uint8_t PIN_DS18B20_DATA  = 4;   // 1-Wire (external 4.7k pull-up to 3.3V)
constexpr uint8_t PIN_DOOR_SENSOR   = 5;   // INPUT_PULLUP (MC-38 NC to GND): LOW = CLOSED, HIGH = OPEN
constexpr uint8_t PIN_BUZZER        = 6;   // OUTPUT -> 1k -> S8050 Base: HIGH = BEEP, LOW = OFF
constexpr uint8_t PIN_LED_STATUS    = 7;   // OUTPUT -> 330R -> LED: HIGH = ON
constexpr uint8_t PIN_I2C_SDA       = 8;   // I2C SDA (SHT30 @ 0x44, 100kHz)
constexpr uint8_t PIN_I2C_SCL       = 9;   // I2C SCL
constexpr uint8_t PIN_TFT_CS        = 10;  // FSPI CS (ILI9341 240x320)
constexpr uint8_t PIN_TFT_MOSI      = 11;  // FSPI MOSI
constexpr uint8_t PIN_TFT_SCK       = 12;  // FSPI SCK
constexpr uint8_t PIN_TFT_MISO      = 13;  // FSPI MISO
constexpr uint8_t PIN_TFT_DC        = 14;  // ILI9341 DC
constexpr uint8_t PIN_PELTIER_EN    = 15;  // OUTPUT -> BTS7960 R_EN+L_EN (10k pull-down): LOW = EMERGENCY OFF
constexpr uint8_t PIN_PELTIER_RPWM  = 16;  // LEDC PWM Ch0 (20kHz, 8-bit): Cooling 0..255
constexpr uint8_t PIN_PELTIER_LPWM  = 17;  // LEDC PWM Ch1 (20kHz, 8-bit): Heating (MUST stay 0 by default)
constexpr uint8_t PIN_HUMIDIFIER    = 18;  // OUTPUT -> PC817 -> IRLZ44N: HIGH = ON, LOW = OFF
constexpr uint8_t PIN_TFT_RST       = 21;  // ILI9341 RST
constexpr uint8_t PIN_BTN_MODE      = 39;  // INPUT_PULLUP: LOW = PRESSED
constexpr uint8_t PIN_BTN_UP        = 40;  // INPUT_PULLUP: LOW = PRESSED
constexpr uint8_t PIN_BTN_DOWN      = 41;  // INPUT_PULLUP: LOW = PRESSED
constexpr uint8_t PIN_BTN_OK        = 42;  // INPUT_PULLUP: LOW = PRESSED
constexpr uint8_t PIN_TFT_BL        = 47;  // LEDC PWM Ch2 (5kHz, 8-bit): 255 on 12V, 75 on UPS
```

---

## 3. Core Data Structures & Safety Invariants (`types.h`)

```cpp
enum class SystemState : uint8_t {
  INIT = 0,
  NORMAL_CONTROL,
  DOOR_OPEN_HOLD,
  UPS_BATTERY_MODE,
  FAULT_FAILSAFE
};

enum class ControlMode : uint8_t { HYSTERESIS = 0, PID };
enum class CommandSource : uint8_t { LOCAL_BTN = 0, WEB_CMD, SYSTEM_FAILSAFE };
enum class AlarmCode : uint8_t {
  NONE = 0,
  DOOR_OPEN_TOO_LONG,
  TEMP_OUT_OF_RANGE,
  HUM_OUT_OF_RANGE,
  POWER_LOSS_12V,
  ERR_SHT30_LOST,
  ERR_DS18B20_LOST,
  ERR_HOT_OVERHEAT
};

struct BoxConfig {
  float t_set   = 15.00f; // Clamp [2.00, 25.00]
  float rh_set  = 65.00f; // Clamp [40.00, 80.00]
  float hyst_t  = 0.50f;  // Clamp [0.20, 2.00]
  float hyst_rh = 3.00f;  // Clamp [1.00, 10.00]
  float kp      = 65.0f;
  float ki      = 1.2f;
  float kd      = 40.0f;
  ControlMode mode = ControlMode::PID;
};
```

### Hard Safety Invariants (`MUST` enforce in actuator wrapper)
1. **Mutual Exclusion:** `rpwm > 0 && lpwm > 0` is strictly forbidden. `setPeltierCooling(uint8_t duty)` `MUST` write `lpwm = 0` before setting `rpwm = duty`. Default operation sets `lpwm = 0` permanently.
2. **State Override Priority (highest to lowest):**
   - `FAULT_FAILSAFE`: Triggered if `sht30_fail_streak >= 3` OR `ds18b20_fail_streak >= 3` (`<= -126.0f`) OR `t_hot >= 65.0f`. Action: `PIN_PELTIER_EN = LOW`, `rpwm = 0`, `lpwm = 0`, `PIN_HUMIDIFIER = LOW`. Exit only when sensors valid for `>= 5` consecutive 1s cycles AND `t_hot <= 50.0f`.
   - `UPS_BATTERY_MODE`: Triggered when `PIN_PWR_12V_SENSE == LOW` (debounced `100ms`). Action: `PIN_PELTIER_EN = LOW`, `rpwm = 0`, `lpwm = 0`, `PIN_HUMIDIFIER = LOW`, `TFT_BL = 75`, MQTT telemetry interval = `10000ms` (instead of `2000ms`). Exit when `12V == HIGH` stable `>= 2000ms` with soft-start (`+50 PWM/s`).
   - `DOOR_OPEN_HOLD`: Triggered when `PIN_DOOR_SENSOR == HIGH` stable `> 3000ms`. Action: `PIN_HUMIDIFIER = LOW`, freeze PID integral term; if open `> 10000ms`, set `alarm_code = DOOR_OPEN_TOO_LONG`; if open `> 30000ms`, cap `rpwm <= 80` (or `0`).
   - `NORMAL_CONTROL`: Closed-loop control active.
3. **Dew-Point Ceiling:** If `rh_box >= 85.0f`, `PIN_HUMIDIFIER` `MUST` be forced `LOW` immediately.
4. **Sensor Error Sentinels:** When `SHT30` read fails, record `t_box = -999.00f`, `rh_box = -999.00f`. When `DS18B20` fails, record `t_hot = -127.00f`.

---

## 4. Control Algorithms (`Ts = 1000 ms`)

- **`HYSTERESIS` Cooling:**
  - `if (t_box >= t_set + hyst_t)` -> ramp `rpwm` to `255` (`+50/s`), `PELTIER_EN = HIGH`.
  - `else if (t_box <= t_set - hyst_t)` -> `rpwm = 0`.
- **`PID` Cooling (`e = t_box - t_set`):**
  - `P = kp * e`
  - `D = -kd * (t_box - prev_t_box) / 1.0f` *(derivative on measurement)*
  - Anti-windup clamping: integrate `I += ki * e * 1.0f` only if output not saturated in direction of `e`; clamp `I` to `[0.0f, 200.0f]`.
  - `u = clamp(round(P + I + D), 0, 255)`; if `u < 25`, output `rpwm = 0`, else `rpwm = u`.
- **Humidifier Burst Control (both modes):**
  - Active when `rh_box <= rh_set - hyst_rh` and `rh_box < 85.0f`: pulse `3000ms ON / 7000ms OFF` until `rh_box >= rh_set`, then `OFF`.

---

## 5. FreeRTOS Task Split & Non-Blocking Requirements

- **Core 1 (Real-time Control & Local UI — NEVER block on Wi-Fi/MQTT):**
  - `TaskFastIO (20ms)`: Debounce 4 buttons (`30ms`), door sensor, `12V` sense, drive non-blocking buzzer pattern state machine.
  - `TaskControl (1000ms)`: Read `SHT30` & `DS18B20` (async conversion `setWaitForConversion(false)`!), evaluate `SystemState` & `AlarmCode`, update `BTS7960` / humidifier, push record to `LogQueue`, refresh TFT values (re-render QR at `{BASE_WEB_URL}/qr?box={box_id}&seq={seq}&h={hash.substr(0,16)}` every `30s` or on `EVENT`).
- **Core 0 (Storage & IoT Networking):**
  - `TaskStorage`: Pop from `LogQueue`, increment `seq`, compute hardware `mbedtls_sha256`, append JSONL line to `/logs/seg_XXXXX.jsonl` (`500` lines/file max) -> `flush()` -> `close()`. On boot, scan latest segment, discard any truncated trailing line, recover `last_seq` & `last_hash`.
  - `TaskNet`: Non-blocking Wi-Fi + NTP (`configTime`) + MQTT (`PubSubClient` or `PsychicMqttClient`). Publish live `/telemetry` & `/event`; when reconnected with `synced_seq < last_seq`, send batches of `<= 10` records to `/sync` and advance `synced_seq` upon `/sync_ack`.
