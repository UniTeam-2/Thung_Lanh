# ĐẶC TẢ BACKEND API, WEB/MOBILE QR GPS & BLOCKCHAIN ANCHOR

- **Mã tài liệu:** `HUMAN-SPEC-03`
- **Tham chiếu Đặc tả Mẹ:** [00_SYSTEM_SPEC.md](../00_SYSTEM_SPEC.md) (`v1.0.0`)
- **Tham chiếu Giao thức:** [02_MQTT_HASH_SPEC.md](./02_MQTT_HASH_SPEC.md)
- **Đối tượng áp dụng & Tính KPI:**
  - **Vai trò 4:** Backend, Database & Blockchain Testnet
  - **Vai trò 5:** Frontend Web Dashboard, Mobile QR Check-in & QA

---

## 1. Kiến trúc Phần mềm Tổng thể

```mermaid
flowchart TB
    subgraph EDGE["Thiết bị / Simulator"]
        BOX["ESP32-S3 / Simulator"]
        TFT["Màn hình TFT (Mã QR động)"]
    end

    subgraph SERVER["Khối Backend (Node.js/TypeScript hoặc Python FastAPI)"]
        BROKER["MQTT Broker (Mosquitto / EMQX)"]
        INGEST["MQTT Ingest & Hash Verifier"]
        ANCHOR["Batch Anchor Service (60s / 30 bản ghi)"]
        API["REST API + WebSocket Server"]
        DB[("Database (PostgreSQL / SQLite)")]
    end

    subgraph CHAIN["Blockchain EVM Testnet"]
        SC["Smart Contract: ColdChainAnchor.sol<br/>(Polygon Amoy / Ethereum Sepolia)"]
    end

    subgraph APPS["Ứng dụng Web (Responsive PC & Điện thoại)"]
        DASH["1. Web Dashboard Điều khiển 2 chiều & Xuất CSV"]
        QR_APP["2. Trang Mobile QR Check-in GPS"]
        VERIFY_APP["3. Trang Truy xuất Hành trình & Verify Blockchain"]
    end

    BOX <-->|"MQTT"| BROKER
    BROKER <--> INGEST
    INGEST --> DB
    INGEST -->|"Push Realtime"| API
    DB <--> ANCHOR
    ANCHOR -->|"Giao dịch neo tip_hash"| SC
    API <--> DB
    API <-->|"Đọc đối chiếu On-chain"| SC
    API <-->|"REST + WebSocket"| DASH
    API <--> QR_APP
    API <--> VERIFY_APP
    TFT -.->|"Camera điện thoại quét URL"| QR_APP
    QR_APP -.->|"Chuyển tab xem minh bạch"| VERIFY_APP
```

---

## 2. Thiết kế Lược đồ Cơ sở Dữ liệu (Database Schema — Vai trò 4)

Hệ thống cần tối thiểu **5 bảng cốt lõi** (dùng PostgreSQL, MySQL hoặc SQLite có bật WAL mode):

1. **`boxes` (Thông tin thiết bị & cấu hình hiện hành):**
   - `box_id` (`PK`, `VARCHAR(32)`), `name`, `online` (`BOOLEAN`), `last_seen_ts`, `current_state`, `current_mode`, `t_set`, `rh_set`, `last_seq`, `last_hash`.
2. **`sensor_records` (Lưu thống nhất cả `TELEMETRY` và `EVENT` theo chuỗi `seq`):**
   - `id` (`PK`), `box_id`, `seq` (`UINT32`), `ts`, `ts_synced`, `msg_type`, `event_name` *(nullable)*, `cmd_src` *(nullable)*, `state`, `mode`, `alarm_code`, `t_box`, `rh_box`, `t_hot`, `t_set`, `rh_set`, `rpwm`, `lpwm`, `humidifier`, `door_open`, `pwr_12v`, `prev_hash`, `hash`, `hash_valid_on_ingest` (`BOOLEAN`), `anchor_id` (`FK nullable`).
   - **Ràng buộc bắt buộc:** `UNIQUE(box_id, seq)` và đánh Index trên `(box_id, seq)` + `(box_id, ts)`.
3. **`handover_checkins` (Nhật ký quét QR bàn giao chặng & tọa độ GPS điện thoại):**
   - `checkin_id` (`PK`), `box_id`, `scanned_seq` (`UINT32`), `scanned_hash_prefix` (`VARCHAR(16)`), `actor_name` (tên người giao/nhận), `actor_role` (`SENDER` | `COURIER` | `RECEIVER` | `INSPECTOR`), `lat` (`DOUBLE`), `lng` (`DOUBLE`), `accuracy_m` (`FLOAT`), `location_note` (tên địa điểm/ghi chú), `qr_verified` (`BOOLEAN` — khớp với `seq` & `hash` của thùng), `created_ts`, `tx_hash` *(nếu neo sự kiện bàn giao lên Blockchain)*.
4. **`blockchain_anchors` (Lịch sử các lô neo Hash lên Testnet):**
   - `anchor_id` (`PK`), `box_id`, `from_seq`, `to_seq`, `tip_hash` (`CHAR(64)` — chính là `hash` của bản ghi `to_seq`), `record_count`, `chain_network` (`sepolia` | `polygon-amoy`), `contract_address`, `tx_hash`, `block_number`, `anchored_ts`, `status` (`PENDING` | `CONFIRMED` | `FAILED`).
5. **`tamper_backup` *(Chỉ dùng cho chế độ Demo bảo vệ đồ án)*:**
   - Lưu giá trị gốc trước khi bấm nút **"Giả lập sửa trộm DB"** để sau khi demo phát hiện gian lận cho hội đồng xem xong có thể bấm **"Khôi phục dữ liệu gốc"** trong 1 giây.

---

## 3. Đặc tả Smart Contract & Cơ chế Neo Hash Blockchain (Vai trò 4)

### 3.1. Tại sao neo `tip_hash` theo Lô (Batch Tip Anchoring)?
Vì trên ESP32-S3 mỗi bản ghi $k$ đều băm nối tiếp $H_k = \text{SHA256}(\text{Data}_k \,\|\, H_{k-1})$, bản thân `hash` tại `to_seq` (`tip_hash`) đã phụ thuộc toán học vào **toàn bộ mọi bản ghi từ `seq = 1` đến `to_seq`**.
- **Chính sách kích hoạt neo lên Testnet:** Khi đủ **`30` bản ghi liên tiếp mới** (không bị khuyết `seq` ở giữa) **HOẶC** mỗi **`60 giây`** (nếu có ít nhất `1` bản ghi mới) **HOẶC** ngay khi có lượt **Quét QR Check-in bàn giao**.
- Cách này không tốn phí gas vô ích cho từng gói 2 giây, không bị nghẽn mempool Testnet, nhưng vẫn khóa chặt toàn bộ chuỗi dữ liệu theo thời gian thực.

### 3.2. Giao diện Smart Contract chuẩn (`ColdChainAnchor.sol` — Solidity `^0.8.20`)
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ColdChainAnchor {
    struct Anchor {
        uint32 fromSeq;
        uint32 toSeq;
        bytes32 tipHash;      // 32-byte raw của chuỗi SHA-256 hex tại toSeq
        uint64 anchoredAt;    // block.timestamp
        address submitter;
    }

    address public owner;
    mapping(bytes32 => Anchor[]) private _boxAnchors;

    event BatchAnchored(
        bytes32 indexed boxIdKey,
        string boxId,
        uint32 fromSeq,
        uint32 toSeq,
        bytes32 tipHash,
        uint64 anchoredAt
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "UNAUTHORIZED");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function anchorBatch(
        string calldata boxId,
        uint32 fromSeq,
        uint32 toSeq,
        bytes32 tipHash
    ) external onlyOwner {
        require(toSeq >= fromSeq && fromSeq > 0, "INVALID_SEQ_RANGE");
        bytes32 key = keccak256(bytes(boxId));
        _boxAnchors[key].push(Anchor({
            fromSeq: fromSeq,
            toSeq: toSeq,
            tipHash: tipHash,
            anchoredAt: uint64(block.timestamp),
            submitter: msg.sender
        }));
        emit BatchAnchored(key, boxId, fromSeq, toSeq, tipHash, uint64(block.timestamp));
    }

    function getAnchorCount(string calldata boxId) external view returns (uint256) {
        return _boxAnchors[keccak256(bytes(boxId))].length;
    }

    function getAnchorAt(string calldata boxId, uint256 index) external view returns (Anchor memory) {
        return _boxAnchors[keccak256(bytes(boxId))][index];
    }
}
```

### 3.3. Quy trình Xác thực Toàn vẹn 3 Tầng (`/verify`)
Khi giảng viên hoặc người nhận bấm **"Xác thực Blockchain"**, Backend/Web thực hiện kiểm tra 3 bước rõ ràng:
1. **Tầng 1 — Kiểm tra không khuyết mẫu (`Sequence Continuity`):** Kiểm tra dãy `seq` từ `1..N` có bị xóa mất dòng nào ở giữa hay không.
2. **Tầng 2 — Tái tính toán chuỗi băm (`Local Hash Chain Re-computation`):** Dựng lại chuỗi Canonical 19 trường từ dữ liệu hiện đang nằm trong Database cho từng dòng `seq = 1..N`, tính lại `recomputed_hash` nối tiếp từ `GENESIS_HASH`. Nếu ai sửa `t_box = 28.0°C` thành `15.0°C` trong DB (kể cả khi họ sửa lại cả cột `hash` trong DB), chuỗi tính lại sẽ lệch ở các lô neo!
3. **Tầng 3 — Đối chiếu trực tiếp Smart Contract (`On-chain Verification`):** Đọc danh sách `Anchor` từ RPC Blockchain Testnet (`getAnchorAt`), so sánh `recomputed_hash[toSeq]` với `Anchor.tipHash` đang lưu bất biến trên Blockchain.
   - Nếu khớp 100%: Trả về **`VALID` (Xanh lá)** kèm danh sách `tx_hash` bấm mở trực tiếp trên **Sepolia Etherscan / PolygonScan**.
   - Nếu lệch ở bất kỳ đâu: Trả về **`TAMPERED` (Đỏ)**, chỉ đích danh **bị sửa tại `seq` số mấy**, trường giá trị đang bị lệch và lô Blockchain nào bắt được gian lận.

---

## 4. Hợp đồng REST API & WebSocket (Vai trò 4 ↔ Vai trò 5)

### 4.1. Danh mục REST Endpoints (`/api/v1`)

| Method & Path | Mục đích | Đầu vào chính (Query / Body) | Đầu ra chính |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/boxes` | Danh sách thùng & trạng thái tổng quan | — | Mảng trạng thái `BOX_N32_01`, `online`, thông số mới nhất |
| `GET /api/v1/boxes/:boxId/telemetry` | Lấy dữ liệu vẽ biểu đồ lịch sử | `?from_ts=&to_ts=&limit=500&mode=` | Mảng điểm đo `t_box`, `rh_box`, `t_hot`, `t_set`, `rpwm`, `state` |
| `GET /api/v1/boxes/:boxId/events` | Lịch sử cảnh báo & sự kiện mở nắp/mất điện | `?limit=100` | Danh sách bản ghi `msg_type = EVENT` |
| `POST /api/v1/boxes/:boxId/cmd` | Gửi lệnh đổi ngưỡng / đổi chế độ `HYSTERESIS`/`PID` | `{ "t_set": 10.0, "rh_set": 65.0, "mode": "PID" }` | `{ "cmd_id", "status": "ACCEPTED", "applied": {...} }` |
| `GET /api/v1/boxes/:boxId/export.csv` | Xuất file CSV chuẩn phục vụ vẽ đồ thị báo cáo | `?from_ts=&to_ts=&experiment_tag=` | File `.csv` có header chuẩn UTF-8 BOM mở thẳng bằng Excel |
| `GET /api/v1/boxes/:boxId/qr-context` | Kiểm tra mã QR vừa quét từ màn hình TFT | `?seq=120&h=f1e5529b65fa6b0f` | Thông tin thùng hiện tại + `qr_authentic: true/false` |
| `POST /api/v1/boxes/:boxId/checkins` | Gửi điểm bàn giao kèm tọa độ GPS điện thoại | `{ "seq", "h", "actor_name", "actor_role", "lat", "lng", "accuracy_m", "location_note" }` | Bản ghi check-in vừa lưu + kích hoạt neo Batch Hash mới |
| `GET /api/v1/boxes/:boxId/journey` | Lấy toàn bộ hành trình GPS + tóm tắt nhiệt ẩm | — | Danh sách các điểm check-in GPS, min/max nhiệt ẩm, số lần mở nắp |
| `GET /api/v1/boxes/:boxId/verify` | Chạy kiểm định toàn vẹn 3 tầng với Blockchain | `?from_seq=1&to_seq=latest` | `{ "verified": true/false, "first_tampered_seq": null/105, "anchors": [...] }` |
| `POST /api/v1/debug/tamper` | *(Demo hội đồng)* Giả lập sửa trộm 1 dòng `t_box` trong DB | `{ "box_id": "BOX_N32_01", "seq": 50, "fake_t_box": 5.00 }` | `{ "tampered_seq": 50, "old_t_box": 22.40, "new_t_box": 5.00 }` |
| `POST /api/v1/debug/restore` | *(Demo hội đồng)* Khôi phục lại dữ liệu gốc sau khi demo | `{ "box_id": "BOX_N32_01" }` | `{ "restored_count": 1 }` |

### 4.2. Kênh WebSocket Realtime (`/ws`)
Backend đẩy tức thời xuống trình duyệt mỗi khi có gói MQTT mới mà không cần Frontend gọi lặp polling:
- Sự kiện: `telemetry:new`, `event:new`, `box:status`, `cmd:ack`, `sync:progress`, `anchor:confirmed`, `checkin:new`.

---

## 5. Đặc tả 3 Giao diện Người dùng Frontend (Vai trò 5)

1. **Màn hình 1 — Dashboard Vận hành & Điều khiển 2 chiều (`/dashboard`):**
   - **Thẻ thông số trực quan (KPI Cards):** Nhiệt độ buồng `T_box` (kèm ngưỡng `T_set`), Độ ẩm `RH_box` (kèm `RH_set`), Nhiệt mặt nóng `T_hot` (đổi màu cam khi `> 55°C`, đỏ khi `>= 65°C`), Công suất PWM (`0–100%`), Trạng thái nắp thùng & nguồn (`12V AC` vs `UPS PIN`).
   - **Bảng điều khiển 2 chiều:** Thanh trượt / ô nhập số `T_set [2..25°C]`, `RH_set [40..80%]`, nút gạt chọn thuật toán **`HYSTERESIS` ↔ `PID`**, nút **`Xuất CSV Báo cáo`** (tự tính sẵn chỉ số thực nghiệm: *Nhiệt độ nhỏ nhất/lớn nhất, độ vọt lố, biên độ dao động xác lập*).
   - **Đồ thị thời gian thực 2 trục:** Đường `T_box` vs `T_set`, đường `RH_box` vs `RH_set`, và biểu đồ miền `RPWM` bên dưới để hội đồng thấy rõ sự khác biệt giữa xung vuông đóng/cắt của `HYSTERESIS` và đường PWM mượt giảm dần của `PID`.
2. **Màn hình 2 — Trang Mobile Quét QR & Bàn giao GPS (`/qr?box=...&seq=...&h=...`):**
   - Mở trực tiếp bằng trình duyệt điện thoại khi quét màn hình TFT (bắt buộc chạy trên **HTTPS** — ví dụ Cloudflare Tunnel / Vercel / Firebase Hosting — vì trình duyệt di động chỉ cho phép gọi `navigator.geolocation.getCurrentPosition()` trên HTTPS hoặc `localhost`).
   - Hiển thị huy hiệu xác thực mã QR của thùng (`Khớp mã băm thiết bị tại seq #...`), tự lấy tọa độ `Latitude, Longitude (± sai số mét)`, cho nhập Tên người giao/nhận + Ghi chú chặng và bấm **`Xác nhận Bàn giao & Ghi vị trí`**.
3. **Màn hình 3 — Trang Truy xuất Chuỗi lạnh & Xác thực Blockchain (`/trace/:boxId`):**
   - Bản đồ trực quan (Leaflet / OpenStreetMap miễn phí không cần thẻ tín dụng API Key) nối các điểm GPS đã quét QR theo trục thời gian, kèm nhật ký sự kiện mở nắp/mất điện.
   - Hộp kiểm định **`Xác thực Toàn vẹn Dữ liệu Blockchain`**: Nút bấm chạy `/verify` hiển thị hiệu ứng kiểm tra từng lô Hash + link mở giao dịch thật trên Explorer Testnet; có khu vực **"Chế độ Demo Hội đồng"** thu gọn chứa nút *Giả lập sửa trộm DB* và *Khôi phục DB*.

---

## 6. Bảng KPI & Tiêu chí Nghiệm thu Phần mềm (Vai trò 4 & Vai trò 5)

| Vai trò | Hạng mục bàn giao | Chỉ số KPI đo lường đạt yêu cầu (Pass Criteria) | Hạn chót khuyến nghị |
| :--- | :--- | :--- | :---: |
| **Vai trò 4 (Backend & Blockchain)** | MQTT Server + REST/WS API + Smart Contract đã deploy lên Testnet | 1. Deploy thật `ColdChainAnchor.sol` lên Sepolia hoặc Polygon Amoy, có địa chỉ Contract & link Explorer công khai.<br/>2. Chạy mượt trọn luồng với Simulator trước khi có mạch thật.<br/>3. API `/verify` phát hiện chính xác 100% khi sửa bất kỳ 1 con số nhiệt/ẩm hoặc xóa 1 dòng trong Database.<br/>4. Xuất file CSV mở bằng Excel không lỗi font, đầy đủ cột thời gian, nhiệt, ẩm, PWM, chế độ. | Bản chạy với Simulator: `<= 08/01/2027`<br/>Hoàn chỉnh Blockchain: `<= 17/01/2027` |
| **Vai trò 5 (Frontend & QA)** | Web App Responsive (PC + Mobile HTTPS) + Bộ đồ thị báo cáo | 1. Trang `/qr` mở trên điện thoại iOS & Android lấy được GPS thật (có HTTPS).<br/>2. Độ trễ hiển thị Dashboard từ lúc thùng gửi MQTT tới lúc lên biểu đồ `< 1 giây`.<br/>3. Giao diện Mobile/PC gọn đẹp, có bản đồ hành trình Leaflet và kịch bản bấm Demo Tamper/Restore trực quan trong 15 giây. | Giao diện chính: `<= 14/01/2027`<br/>Hoàn chỉnh Demo: `<= 25/01/2027` |
