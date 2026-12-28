# AI CODING CONTEXT — BACKEND API, BLOCKCHAIN & WEB FRONTEND CONTRACT

- **Spec-Ref:** `00_SYSTEM_SPEC.md v1.0.0`
- **Human-Spec-Ref:** `specs for human/03_WEB_API_BLOCKCHAIN_SPEC.md`
- **Protocol-Ref:** `specs for AI/02_MQTT_SCHEMA_AND_HASH.md`
- **Workspace Paths:** `app_web/backend` and `app_web/frontend`

---

## 1. Backend Ingest & Database Invariants (`app_web/backend`)

1. **Idempotent Storage:** Primary uniqueness on `sensor_records` `MUST` be `UNIQUE(box_id, seq)`.
   - On `/telemetry`, `/event`, or `/sync`: verify single-record canonical `SHA-256` format (`hash == sha256(canonical(record))`). Store `hash_valid_on_ingest`.
   - If `(box_id, seq)` already exists with identical `hash`, ignore insert and still include `seq` in `/sync_ack`.
2. **Batch Blockchain Anchoring Policy:**
   - Target EVM Testnet: **Ethereum Sepolia** (`chainId: 11155111`) or **Polygon Amoy** (`chainId: 80002`), configured via `RPC_URL`, `PRIVATE_KEY`, `CONTRACT_ADDRESS`.
   - Trigger `ColdChainAnchor.anchorBatch(boxId, fromSeq, toSeq, tipHashBytes32)` whenever:
     - `30` contiguous unanchored records (`fromSeq..toSeq` with zero sequence gaps) are available, OR
     - `60 seconds` elapsed with `>= 1` contiguous unanchored record, OR
     - Immediately after a new `POST /api/v1/boxes/:boxId/checkins` is recorded.
   - `tipHashBytes32` = `"0x" + record[toSeq].hash` (`32` bytes).
   - Fallback resilience: If Testnet RPC is temporarily unreachable or wallet has 0 gas, queue anchor job in `blockchain_anchors` with `status = 'PENDING'` and retry with exponential backoff; never crash MQTT ingest.

---

## 2. REST API Contract (`/api/v1`)

All JSON responses use `Content-Type: application/json`. Timestamps `ts` are Unix epoch seconds (`number`).

### 2.1. `GET /api/v1/boxes`
Returns array of boxes with latest snapshot:
```json
[
  {
    "box_id": "BOX_N32_01",
    "online": true,
    "last_seen_ts": 1798368100,
    "state": "NORMAL_CONTROL",
    "mode": "PID",
    "alarm_code": "NONE",
    "t_box": 15.05,
    "rh_box": 64.90,
    "t_hot": 44.20,
    "t_set": 15.00,
    "rh_set": 65.00,
    "rpwm": 112,
    "lpwm": 0,
    "humidifier": false,
    "door_open": false,
    "pwr_12v": true,
    "last_seq": 320,
    "last_hash": "9a1c..."
  }
]
```

### 2.2. `GET /api/v1/boxes/:boxId/telemetry?from_ts=&to_ts=&limit=500`
Returns `{ "box_id": "BOX_N32_01", "records": TelemetryOrEventRecord[] }` ordered by `seq ASC`.

### 2.3. `POST /api/v1/boxes/:boxId/cmd`
- Request: `{ "t_set": 12.0, "rh_set": 65.0, "mode": "PID" }`
- Validation: Reject `400` if `t_set < 2.0 || t_set > 25.0 || rh_set < 40.0 || rh_set > 80.0`.
- Publishes `CommandMessage` to `coldchain/v1/{boxId}/cmd`, awaits matching `cmd_id` on `/cmd_ack` (timeout `4000ms`; if offline/timeout, returns `202` `{ "cmd_id", "status": "TIMEOUT_OR_OFFLINE" }`).

### 2.4. `GET /api/v1/boxes/:boxId/export.csv?from_ts=&to_ts=`
- Returns `text/csv; charset=utf-8` prefixed with UTF-8 BOM (`\uFEFF`) for direct Excel opening.
- Exact CSV Header:
  `seq,ts,iso_time_vn,msg_type,event_name,state,mode,alarm_code,t_box,t_set,rh_box,rh_set,t_hot,rpwm,humidifier,door_open,pwr_12v,hash`

### 2.5. `GET /api/v1/boxes/:boxId/qr-context?seq=120&h=f1e5529b65fa6b0f`
- Looks up `(boxId, seq)` in `sensor_records` (or checks if `seq > last_seq` when box is temporarily offline).
- Returns:
```json
{
  "box_id": "BOX_N32_01",
  "scanned_seq": 120,
  "qr_status": "VERIFIED",
  "box_snapshot": { "t_box": 15.10, "rh_box": 65.00, "state": "NORMAL_CONTROL", "online": true }
}
```
*(`qr_status`: `"VERIFIED"` if `record.hash.startsWith(h)`, `"PENDING_OFFLINE_SYNC"` if `seq > db.last_seq`, `"MISMATCH_INVALID"` if `seq` exists and prefix mismatches).*

### 2.6. `POST /api/v1/boxes/:boxId/checkins`
- Request:
```json
{
  "scanned_seq": 120,
  "scanned_hash_prefix": "f1e5529b65fa6b0f",
  "actor_name": "Nguyễn Văn A",
  "actor_role": "COURIER",
  "lat": 10.773412,
  "lng": 106.659812,
  "accuracy_m": 12.5,
  "location_note": "Kho Dược Bệnh viện Chợ Rẫy"
}
```
- Saves to `handover_checkins`, broadcasts WS `checkin:new`, and triggers immediate batch anchor if unanchored records exist.

### 2.7. `GET /api/v1/boxes/:boxId/verify`
Executes **3-tier cryptographic audit** over all records `1..N`:
1. Sequence gap check (`expected_seq == record.seq`).
2. Recompute canonical `SHA-256` from DB columns starting at `GENESIS_HASH` (`prev_hash` linkage + self-hash).
3. Query `ColdChainAnchor.getAnchorCount(boxId)` & `getAnchorAt(boxId, i)` on-chain and verify `recomputed_hash[anchor.toSeq] === anchor.tipHash`.
- Response:
```json
{
  "box_id": "BOX_N32_01",
  "verified": false,
  "total_records_checked": 120,
  "sequence_continuous": true,
  "local_chain_valid": false,
  "onchain_anchors_valid": false,
  "first_tampered_seq": 50,
  "failure_reason": "HASH_MISMATCH_AT_SEQ_50",
  "anchors": [
    {
      "from_seq": 1,
      "to_seq": 30,
      "db_recomputed_tip": "a1b2...",
      "onchain_tip": "a1b2...",
      "matched": true,
      "tx_hash": "0x...",
      "explorer_url": "https://sepolia.etherscan.io/tx/0x..."
    },
    {
      "from_seq": 31,
      "to_seq": 60,
      "db_recomputed_tip": "dead...",
      "onchain_tip": "9988...",
      "matched": false,
      "tx_hash": "0x...",
      "explorer_url": "https://sepolia.etherscan.io/tx/0x..."
    }
  ]
}
```

### 2.8. Demo Endpoints (`POST /api/v1/debug/tamper` & `POST /api/v1/debug/restore`)
- `/debug/tamper`: Backs up original row `(box_id, seq)` into `tamper_backup` (if not already backed up), then directly updates `sensor_records.t_box = fake_t_box` in SQL **without** changing on-chain state.
- `/debug/restore`: Restores original row values from `tamper_backup` and clears backup entries for `box_id`.

---

## 3. WebSocket Events (`ws://<host>/ws`)

Server pushes JSON `{ "type": "<event_type>", "data": { ... } }`:
- `telemetry:new` -> `TelemetryRecord`
- `event:new` -> `EventRecord`
- `box:status` -> `StatusMessage`
- `cmd:ack` -> `CommandAckMessage`
- `checkin:new` -> saved `HandoverCheckin`
- `anchor:confirmed` -> saved `BlockchainAnchor`

---

## 4. Frontend Routes & UX Requirements (`app_web/frontend`)

1. **`/dashboard` (Desktop & Mobile Responsive):**
   - Live status header (`ONLINE`/`OFFLINE`, `SystemState` badge, `12V AC` vs `UPS BATTERY`, active `AlarmCode` banner).
   - Real-time dual chart (`T_box` vs `T_set`, `RH_box` vs `RH_set`, plus `RPWM 0..255` area sub-chart) + summary metrics calculator (min, max, overshoot, steady-state peak-to-peak ripple).
   - Two-way control form (`t_set`, `rh_set`, `HYSTERESIS` | `PID` toggle) + `Export CSV` button.
2. **`/qr` (`?box=BOX_N32_01&seq=120&h=f1e5529b65fa6b0f`):**
   - Mobile-first single-hand layout; `MUST` support HTTPS deployment so `navigator.geolocation.getCurrentPosition({ enableHighAccuracy: true })` works on iOS Safari & Android Chrome.
   - Displays QR authenticity status from `/qr-context`, current box temperature/state, auto-captured GPS coordinates, actor form (`actor_name`, `actor_role`, `location_note`), and CTA to `/trace/:boxId`.
3. **`/trace/:boxId` (Cold-Chain Journey & Blockchain Verifier):**
   - OpenStreetMap + `Leaflet` journey map connecting GPS check-in pins + timeline of `EVENT` logs (door opens, power losses).
   - **"Verify Blockchain Integrity"** panel rendering 3-tier verification result (`GREEN` Valid vs `RED` Tampered at `seq #X` with direct Testnet Explorer links), plus collapsible **"Committee Demo Panel"** (`Tamper DB Record` / `Restore Original DB`).
