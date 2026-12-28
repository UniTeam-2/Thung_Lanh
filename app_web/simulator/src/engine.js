import { round2, SENTINEL_DS18B20_ERR, SENTINEL_SHT30_ERR } from "./hash.js";

// Physical constants per 03_SIMULATOR_CONTRACT.md
const T_AMB = 29.0;
const RH_AMB = 72.0;
const TAU_HOT = 25.0;
const TAU_BOX = 180.0;

// Safety constants per 00_SYSTEM_SPEC.md
const T_SET_MIN = 2.0;
const T_SET_MAX = 25.0;
const RH_SET_MIN = 40.0;
const RH_SET_MAX = 80.0;
const T_HOT_MAX_FAULT = 65.0;
const T_HOT_RECOVER = 50.0;
const RH_MAX_SAFE = 85.0;

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

/**
 * Digital Twin of ESP32-S3 N16R8 Firmware + 6-8L Peltier Chamber Physics.
 */
export class ColdBoxEngine {
  constructor({ boxId = "BOX_N32_01", webBaseUrl = "https://thunglanh32.web.app", storage }) {
    this.boxId = boxId;
    this.webBaseUrl = webBaseUrl.replace(/\/+$/, "");
    this.storage = storage;

    // Physical plant true internal states
    this.trueTBox = 28.5;
    this.trueRhBox = 68.0;
    this.trueTHot = 29.2;

    // Hardware inputs & fault injection flags
    this.doorOpen = false;
    this.pwr12v = true;
    this.faultSht30 = false;
    this.faultDs18b20 = false;
    this.faultHotFan = false;
    this.tsSynced = true;

    // Firmware runtime states
    this.state = "INIT";
    this.alarmCode = "NONE";
    this.rpwm = 0;
    this.lpwm = 0; // Safety invariant: always 0 in normal cooling
    this.humidifier = false;

    // Counters & timers (in simulated 1s ticks)
    this.simElapsedSec = 0;
    this.simClockUnix = Math.floor(Date.now() / 1000);
    this.doorOpenDurationSec = 0;
    this.pwr12vStableSec = 2;
    this.sht30FailStreak = 0;
    this.ds18b20FailStreak = 0;
    this.healthyRecoveryStreak = 0;
    this.overheatLatched = false;
    this.pullDownReached = false;
    this.humOutStreakSec = 0;

    // PID & Burst humidifier states
    this.pidIntegral = 0.0;
    this.prevMeasuredTBox = null;
    this.humBurstActive = false;
    this.humBurstPhaseSec = 0; // 0..9 (0..2 = 3s ON, 3..9 = 7s OFF)

    // Telemetry cadence tracker
    this.secSinceLastTelemetry = 0;
  }

  get config() {
    return this.storage.nvs;
  }

  getQrUrl() {
    const hashPrefix = this.storage.lastHash.slice(0, 16);
    return `${this.webBaseUrl}/qr?box=${encodeURIComponent(this.boxId)}&seq=${this.storage.lastSeq}&h=${hashPrefix}`;
  }

  /**
   * Advances physics & firmware control loop by 1.0s simulated time.
   * Returns an array of newly persisted records (EVENTs and/or periodic TELEMETRY).
   */
  stepOneSecond(noiseFn = () => (Math.random() - 0.5) * 0.04) {
    const emitted = [];
    const dt = 1.0;
    this.simElapsedSec += 1;
    this.simClockUnix += 1;

    // 1. Advance chamber & heatsink physics using current actuator outputs
    this._stepPhysics(dt, noiseFn);

    // 2. Sample sensors (applying fault injection sentinels)
    const measuredTBox = this.faultSht30 ? SENTINEL_SHT30_ERR : round2(this.trueTBox);
    const measuredRhBox = this.faultSht30 ? SENTINEL_SHT30_ERR : round2(this.trueRhBox);
    const measuredTHot = this.faultDs18b20 ? SENTINEL_DS18B20_ERR : round2(this.trueTHot);

    if (this.faultSht30) {
      this.sht30FailStreak += 1;
    } else {
      this.sht30FailStreak = 0;
    }

    if (this.faultDs18b20 || measuredTHot <= -126.0) {
      this.ds18b20FailStreak += 1;
    } else {
      this.ds18b20FailStreak = 0;
    }

    if (!this.faultDs18b20 && measuredTHot >= T_HOT_MAX_FAULT) {
      this.overheatLatched = true;
    }

    // Track door & 12V stability durations
    if (this.doorOpen) {
      this.doorOpenDurationSec += 1;
    } else {
      this.doorOpenDurationSec = 0;
    }

    if (this.pwr12v) {
      this.pwr12vStableSec += 1;
    } else {
      this.pwr12vStableSec = 0;
    }

    // 3. Evaluate Priority State Machine & AlarmCode
    const prevState = this.state;
    const prevAlarm = this.alarmCode;

    const hasSensorFault =
      this.sht30FailStreak >= 3 || this.ds18b20FailStreak >= 3 || this.overheatLatched;

    if (this.state === "FAULT_FAILSAFE") {
      const sensorsHealthyNow =
        !this.faultSht30 && !this.faultDs18b20 && measuredTHot <= T_HOT_RECOVER;
      if (sensorsHealthyNow) {
        this.healthyRecoveryStreak += 1;
      } else {
        this.healthyRecoveryStreak = 0;
      }
      if (this.healthyRecoveryStreak >= 5) {
        this.overheatLatched = false;
        this.healthyRecoveryStreak = 0;
        this.state = this._resolveNonFaultState();
      }
    } else if (hasSensorFault) {
      this.state = "FAULT_FAILSAFE";
      this.healthyRecoveryStreak = 0;
    } else {
      this.state = this._resolveNonFaultState();
    }

    this.alarmCode = this._evaluateAlarmCode(measuredTBox, measuredRhBox, measuredTHot);

    // 4. Compute Actuator Outputs (BTS7960 Peltier & 5V Ultrasonic Humidifier)
    this._updateActuators(measuredTBox, measuredRhBox);

    // 5. Emit immediate EVENT records on critical transitions
    if (prevState !== "INIT" && this.state === "FAULT_FAILSAFE" && prevState !== "FAULT_FAILSAFE") {
      emitted.push(
        this._createAndStoreRecord("EVENT", measuredTBox, measuredRhBox, measuredTHot, {
          event_name: "FAULT_TRIGGERED",
          cmd_src: "SYSTEM_FAILSAFE",
        })
      );
    } else if (prevState === "FAULT_FAILSAFE" && this.state !== "FAULT_FAILSAFE") {
      emitted.push(
        this._createAndStoreRecord("EVENT", measuredTBox, measuredRhBox, measuredTHot, {
          event_name: "FAULT_CLEARED",
          cmd_src: "SYSTEM_FAILSAFE",
        })
      );
    } else if (prevAlarm !== "DOOR_OPEN_TOO_LONG" && this.alarmCode === "DOOR_OPEN_TOO_LONG") {
      emitted.push(
        this._createAndStoreRecord("EVENT", measuredTBox, measuredRhBox, measuredTHot, {
          event_name: "DOOR_OPEN",
          cmd_src: "SYSTEM_FAILSAFE",
        })
      );
    }

    // 6. Emit periodic TELEMETRY (every 2s on 12V, every 10s on UPS_BATTERY_MODE)
    this.secSinceLastTelemetry += 1;
    const telemetryPeriodSec = this.state === "UPS_BATTERY_MODE" ? 10 : 2;
    if (this.secSinceLastTelemetry >= telemetryPeriodSec || this.storage.lastSeq === 0) {
      this.secSinceLastTelemetry = 0;
      emitted.push(
        this._createAndStoreRecord("TELEMETRY", measuredTBox, measuredRhBox, measuredTHot)
      );
    }

    return emitted;
  }

  _resolveNonFaultState() {
    if (!this.pwr12v || this.pwr12vStableSec < 2) {
      return "UPS_BATTERY_MODE";
    }
    if (this.doorOpen && this.doorOpenDurationSec >= 3) {
      return "DOOR_OPEN_HOLD";
    }
    return "NORMAL_CONTROL";
  }

  _evaluateAlarmCode(measuredTBox, measuredRhBox) {
    if (this.overheatLatched) return "ERR_HOT_OVERHEAT";
    if (this.sht30FailStreak >= 3) return "ERR_SHT30_LOST";
    if (this.ds18b20FailStreak >= 3) return "ERR_DS18B20_LOST";
    if (!this.pwr12v) return "POWER_LOSS_12V";
    if (this.doorOpen && this.doorOpenDurationSec > 10) return "DOOR_OPEN_TOO_LONG";

    const { t_set, rh_set } = this.config;
    if (!this.faultSht30) {
      if (Math.abs(measuredTBox - t_set) <= 1.0) {
        this.pullDownReached = true;
      }
      if (this.pullDownReached && Math.abs(measuredTBox - t_set) > 2.0) {
        return "TEMP_OUT_OF_RANGE";
      }
      if (Math.abs(measuredRhBox - rh_set) > 10.0) {
        this.humOutStreakSec += 1;
        if (this.humOutStreakSec >= 15) {
          return "HUM_OUT_OF_RANGE";
        }
      } else {
        this.humOutStreakSec = 0;
      }
    }
    return "NONE";
  }

  _updateActuators(measuredTBox, measuredRhBox) {
    // Hard invariant: LPWM is always 0
    this.lpwm = 0;

    if (this.state === "FAULT_FAILSAFE" || this.state === "UPS_BATTERY_MODE" || this.state === "INIT") {
      this.rpwm = 0;
      this.humidifier = false;
      this.humBurstActive = false;
      return;
    }

    const { t_set, rh_set, hyst_t, hyst_rh, kp, ki, kd, mode } = this.config;

    // Temperature Cooling Control (HYSTERESIS vs PID)
    let targetRpwm = this.rpwm;
    if (mode === "HYSTERESIS") {
      if (measuredTBox >= t_set + hyst_t) {
        targetRpwm = Math.min(255, this.rpwm + 50); // Soft-start +50 PWM/s
      } else if (measuredTBox <= t_set - hyst_t) {
        targetRpwm = 0;
      }
    } else {
      // PID with Derivative-on-Measurement and Clamping Anti-Windup
      const err = measuredTBox - t_set;
      const pTerm = kp * err;
      const dTerm =
        this.prevMeasuredTBox === null || this.prevMeasuredTBox <= -900
          ? 0.0
          : -kd * (measuredTBox - this.prevMeasuredTBox);

      // Freeze integral if door is open (DOOR_OPEN_HOLD)
      if (this.state !== "DOOR_OPEN_HOLD") {
        const tentative = pTerm + this.pidIntegral + dTerm;
        const saturatedHigh = tentative >= 255 && err > 0;
        const saturatedLow = tentative <= 0 && err < 0;
        if (!saturatedHigh && !saturatedLow) {
          this.pidIntegral = clamp(this.pidIntegral + ki * err, 0.0, 200.0);
        }
      }

      const rawOut = Math.round(pTerm + this.pidIntegral + dTerm);
      const clampedOut = clamp(rawOut, 0, 255);
      const desired = clampedOut < 25 ? 0 : clampedOut;
      // Soft-start rate limit (+50 PWM/s) after power restore or abrupt step
      targetRpwm = desired > this.rpwm ? Math.min(desired, this.rpwm + 50) : desired;
    }

    this.prevMeasuredTBox = measuredTBox;

    // Door Open > 30s safety cap on Peltier to prevent heavy frost/condensation
    if (this.state === "DOOR_OPEN_HOLD" && this.doorOpenDurationSec > 30) {
      targetRpwm = Math.min(targetRpwm, 80);
    }

    this.rpwm = clamp(Math.round(targetRpwm), 0, 255);

    // Humidifier Burst Control (3s ON / 7s OFF) + 85% Dew-Point Lock + Door Hold off
    if (this.state === "DOOR_OPEN_HOLD" || measuredRhBox >= RH_MAX_SAFE) {
      this.humidifier = false;
      this.humBurstActive = false;
      this.humBurstPhaseSec = 0;
      return;
    }

    if (!this.humBurstActive && measuredRhBox <= rh_set - hyst_rh) {
      this.humBurstActive = true;
      this.humBurstPhaseSec = 0;
    } else if (this.humBurstActive && measuredRhBox >= rh_set) {
      this.humBurstActive = false;
      this.humBurstPhaseSec = 0;
    }

    if (this.humBurstActive) {
      this.humidifier = this.humBurstPhaseSec < 3;
      this.humBurstPhaseSec = (this.humBurstPhaseSec + 1) % 10;
    } else {
      this.humidifier = false;
    }
  }

  _stepPhysics(dt, noiseFn) {
    const duty = this.rpwm / 255.0;
    const fanEff = this.faultHotFan || !this.pwr12v ? 0.0 : 1.0;
    const targetHot = fanEff > 0 ? T_AMB + 23.0 * duty : T_AMB + 52.0 * duty;
    this.trueTHot += (dt / TAU_HOT) * (targetHot - this.trueTHot);

    const copFactor = Math.max(0.25, 1.0 - Math.max(0.0, this.trueTHot - 45.0) * 0.025);
    const qCool = 21.5 * duty * copFactor;
    const kLeak = 1.0 + (this.doorOpen ? 5.0 : 0.0);
    const dTBox = (dt / TAU_BOX) * (-qCool + kLeak * (T_AMB - this.trueTBox));
    const nextTBox = this.trueTBox + dTBox + noiseFn();

    // Thermo-hygrometric cross-coupling: cooling air raises %RH
    const dRhCoupling = -1.4 * (nextTBox - this.trueTBox);
    const dRhHum = (this.humidifier && this.pwr12v ? 1.15 : 0.0) * dt;
    const dRhCond = -0.04 * Math.max(0.0, this.trueRhBox - 76.0) * dt;
    const dRhDoor = this.doorOpen ? 0.08 * (RH_AMB - this.trueRhBox) * dt : 0.0;

    this.trueRhBox = clamp(
      this.trueRhBox + dRhCoupling + dRhHum + dRhCond + dRhDoor,
      20.0,
      99.0
    );
    this.trueTBox = nextTBox;
  }

  /**
   * Immediate user/hardware action helpers that emit instant EVENT records.
   */
  setDoorOpen(isOpen) {
    if (this.doorOpen === isOpen) return null;
    this.doorOpen = isOpen;
    if (isOpen) {
      this.doorOpenDurationSec = 1;
    } else {
      this.doorOpenDurationSec = 0;
      if (this.state === "DOOR_OPEN_HOLD") {
        this.state = this._resolveNonFaultState();
      }
    }
    return this._emitImmediateEvent(isOpen ? "DOOR_OPEN" : "DOOR_CLOSE", "SYSTEM_FAILSAFE");
  }

  setPower12v(hasPower) {
    if (this.pwr12v === hasPower) return null;
    this.pwr12v = hasPower;
    if (!hasPower) {
      this.pwr12vStableSec = 0;
      if (this.state !== "FAULT_FAILSAFE") {
        this.state = "UPS_BATTERY_MODE";
      }
      this.alarmCode = this._evaluateAlarmCode(this.currentMeasuredTBox(), this.currentMeasuredRhBox());
      this.rpwm = 0;
      this.humidifier = false;
      return this._emitImmediateEvent("POWER_LOSS", "SYSTEM_FAILSAFE");
    }
    this.pwr12vStableSec = 2;
    if (this.state !== "FAULT_FAILSAFE") {
      this.state = this._resolveNonFaultState();
    }
    this.alarmCode = this._evaluateAlarmCode(this.currentMeasuredTBox(), this.currentMeasuredRhBox());
    return this._emitImmediateEvent("POWER_RESTORED", "SYSTEM_FAILSAFE");
  }

  /**
   * Applies configuration update from Web CMD or simulated 4 local buttons,
   * clamping values to safety limits per 00_SYSTEM_SPEC.md.
   */
  applyConfigUpdate({ t_set, rh_set, mode }, cmdSrc = "WEB_CMD") {
    let clamped = false;
    const next = {
      t_set: this.config.t_set,
      rh_set: this.config.rh_set,
      mode: this.config.mode,
    };

    if (t_set !== undefined) {
      const num = Number(t_set);
      if (Number.isNaN(num)) {
        return { result: "REJECTED", applied: next, message: "Invalid t_set number" };
      }
      const c = round2(clamp(num, T_SET_MIN, T_SET_MAX));
      if (Math.abs(c - num) > 0.001) clamped = true;
      next.t_set = c;
    }

    if (rh_set !== undefined) {
      const num = Number(rh_set);
      if (Number.isNaN(num)) {
        return { result: "REJECTED", applied: next, message: "Invalid rh_set number" };
      }
      const c = round2(clamp(num, RH_SET_MIN, RH_SET_MAX));
      if (Math.abs(c - num) > 0.001) clamped = true;
      next.rh_set = c;
    }

    if (mode !== undefined) {
      if (mode !== "HYSTERESIS" && mode !== "PID") {
        return { result: "REJECTED", applied: next, message: "Unsupported ControlMode" };
      }
      if (mode !== this.config.mode) {
        this.pidIntegral = 0.0;
        this.pullDownReached = false;
      }
      next.mode = mode;
    }

    this.storage.saveNvs(next);
    const eventRecord = this._emitImmediateEvent("CONFIG_CHANGED", cmdSrc);
    return {
      result: clamped ? "CLAMPED" : "ACCEPTED",
      applied: next,
      message: clamped ? "Clamped to safety bounds and saved to NVS" : "Config saved to NVS",
      eventRecord,
    };
  }

  clearFaultCommand() {
    this.faultSht30 = false;
    this.faultDs18b20 = false;
    this.faultHotFan = false;
    if (this.trueTHot <= T_HOT_RECOVER) {
      this.overheatLatched = false;
      this.sht30FailStreak = 0;
      this.ds18b20FailStreak = 0;
      if (this.state === "FAULT_FAILSAFE") {
        this.state = this._resolveNonFaultState();
        this.alarmCode = "NONE";
        return this._emitImmediateEvent("FAULT_CLEARED", "WEB_CMD");
      }
    }
    return null;
  }

  currentMeasuredTBox() {
    return this.faultSht30 ? SENTINEL_SHT30_ERR : round2(this.trueTBox);
  }

  currentMeasuredRhBox() {
    return this.faultSht30 ? SENTINEL_SHT30_ERR : round2(this.trueRhBox);
  }

  currentMeasuredTHot() {
    return this.faultDs18b20 ? SENTINEL_DS18B20_ERR : round2(this.trueTHot);
  }

  _emitImmediateEvent(eventName, cmdSrc) {
    return this._createAndStoreRecord(
      "EVENT",
      this.currentMeasuredTBox(),
      this.currentMeasuredRhBox(),
      this.currentMeasuredTHot(),
      {
        event_name: eventName,
        cmd_src: cmdSrc,
      }
    );
  }

  _createAndStoreRecord(msgType, tBox, rhBox, tHot, extra = {}) {
    const draft = {
      box_id: this.boxId,
      ts: this.simClockUnix,
      ts_synced: this.tsSynced,
      msg_type: msgType,
      ...(msgType === "EVENT" ? { event_name: extra.event_name, cmd_src: extra.cmd_src } : {}),
      state: this.state,
      mode: this.config.mode,
      alarm_code: this.alarmCode,
      t_box: tBox,
      rh_box: rhBox,
      t_hot: tHot,
      t_set: round2(this.config.t_set),
      rh_set: round2(this.config.rh_set),
      rpwm: this.rpwm,
      lpwm: this.lpwm,
      humidifier: this.humidifier,
      door_open: this.doorOpen,
      pwr_12v: this.pwr12v,
    };
    return this.storage.appendRecord(draft);
  }

  getSnapshot() {
    return {
      box_id: this.boxId,
      sim_elapsed_sec: this.simElapsedSec,
      ts: this.simClockUnix,
      state: this.state,
      mode: this.config.mode,
      alarm_code: this.alarmCode,
      t_box: this.currentMeasuredTBox(),
      rh_box: this.currentMeasuredRhBox(),
      t_hot: this.currentMeasuredTHot(),
      t_set: round2(this.config.t_set),
      rh_set: round2(this.config.rh_set),
      rpwm: this.rpwm,
      lpwm: this.lpwm,
      humidifier: this.humidifier,
      door_open: this.doorOpen,
      pwr_12v: this.pwr12v,
      faults: {
        sht30: this.faultSht30,
        ds18b20: this.faultDs18b20,
        hot_fan: this.faultHotFan,
      },
      last_seq: this.storage.lastSeq,
      synced_seq: this.storage.nvs.synced_seq,
      unsynced_count: Math.max(0, this.storage.lastSeq - this.storage.nvs.synced_seq),
      last_hash: this.storage.lastHash,
      qr_url: this.getQrUrl(),
    };
  }
}
