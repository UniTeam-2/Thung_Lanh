# Backend API, Database & Blockchain Anchor (`app_web/backend`)

- **Phụ trách chính:** **Trần Trọng Nhân** *(Vai trò 4 — Nhánh Git: `backend`)*
- **Đặc tả bắt buộc tuân thủ:**
  - Đặc tả Mẹ: [`../../docs/SPECS/00_SYSTEM_SPEC.md`](../../docs/SPECS/00_SYSTEM_SPEC.md)
  - Hợp đồng MQTT & Chuỗi băm `SHA-256` (kèm 2 Golden Test Vectors): [`../../docs/SPECS/specs for AI/02_MQTT_SCHEMA_AND_HASH.md`](../../docs/SPECS/specs%20for%20AI/02_MQTT_SCHEMA_AND_HASH.md)
  - Hợp đồng REST API (`/api/v1`), WebSocket (`/ws`) & Batch Blockchain: [`../../docs/SPECS/specs for AI/04_APP_WEB_CONTRACT.md`](../../docs/SPECS/specs%20for%20AI/04_APP_WEB_CONTRACT.md)
  - Đặc tả chi tiết DB & Smart Contract `ColdChainAnchor.sol`: [`../../docs/SPECS/specs for human/03_WEB_API_BLOCKCHAIN_SPEC.md`](../../docs/SPECS/specs%20for%20human/03_WEB_API_BLOCKCHAIN_SPEC.md)
  - Lưu ý chờ chốt bổ sung: [`../../NOTICE/README.md`](../../NOTICE/README.md)

## Quy trình phát triển cùng Simulator
1. Mở một terminal chạy bộ giả lập ở `../simulator`:
   ```powershell
   cd ../simulator
   npm install
   npm start
   ```
   *(Simulator tự bật MQTT Broker ở `mqtt://localhost:1883` và giao diện tiêm 8 kịch bản lỗi ở `http://localhost:4099`).*
2. Xây dựng Backend tại thư mục này (`app_web/backend`), kết nối vào `MQTT_URL=mqtt://localhost:1883`.
3. **Bảo mật bắt buộc:** Tạo file `.env.example` mẫu; tuyệt đối **không** commit file `.env` chứa `PRIVATE_KEY` ví Testnet (Sepolia / Polygon Amoy) lên GitHub.

## Các mốc nghiệm thu chính
- **`KPI-B1` (`05/01/2027`):** Hoàn thành MQTT Ingest (kiểm tra `SHA-256` + chống trùng `UNIQUE(box_id, seq)` + trả `/sync_ack`), Database, WebSocket `/ws` và các REST API cơ bản để Frontend ghép nối.
- **`KPI-B2` (`17/01/2027`):** Deploy `ColdChainAnchor.sol` lên Testnet, tự động neo lô Hash, hoàn thiện kiểm định 3 tầng `GET /api/v1/boxes/:boxId/verify`, `/export.csv` (UTF-8 BOM) và `/debug/tamper` + `/debug/restore`.
