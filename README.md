# Thùng Lạnh Thông Minh IoT — Đồ Án 1 (Nhóm 32)

> **Đề tài:** Thiết kế mô hình thùng lạnh giám sát và ổn định nhiệt độ, độ ẩm ứng dụng công nghệ IoT.  
> **Nền tảng cốt lõi:** `ESP32-S3-DevKitC-1 N16R8` (`16MB Flash`, `8MB OPI PSRAM`) + `SHT30 / DS18B20 / Peltier TEC1-12706` + `MQTT` + `SHA-256 Hash Chain (LittleFS)` + `Web Dashboard / QR GPS` + `Blockchain Testnet`.

> [!WARNING]
> **BẮT BUỘC ĐỌC TRƯỚC KHI CODE / VẼ MẠCH:**  
> Trước khi sửa code hoặc sơ đồ mạch, mọi thành viên phải kiểm tra thư mục [**`NOTICE/`**](./NOTICE/README.md) để nắm các điểm đang chờ đồng bộ giữa [NGUYEN_LY_HOAT_DONG.md](./docs/NGUYEN_LY_HOAT_DONG.md) và bộ Đặc tả hệ thống [00_SYSTEM_SPEC.md](./docs/SPECS/00_SYSTEM_SPEC.md).

---

## 1. Danh sách thành viên & Phân nhánh làm việc

Chi tiết nhiệm vụ và mốc tiến độ xem tại [**`PHAN_CONG.md`**](./PHAN_CONG.md) và Ma trận KPI trong [**`04_SIMULATION_TEST_SPEC.md`**](./docs/SPECS/specs%20for%20human/04_SIMULATION_TEST_SPEC.md).

| Vai trò | Phụ trách | Nhánh Git | Thư mục làm việc chính | Đặc tả bắt buộc đọc |
| :--- | :--- | :---: | :--- | :--- |
| **1. Cơ khí & Nhiệt – Động lực** | **Cao Minh Thiện** | `mechanical` | [`mechanical/`](./mechanical/README.md) | [NGUYEN_LY_HOAT_DONG.md](./docs/NGUYEN_LY_HOAT_DONG.md), [01_HARDWARE_CONTROL_SPEC.md](./docs/SPECS/specs%20for%20human/01_HARDWARE_CONTROL_SPEC.md) |
| **2. Điện tử & PCB Carrier Board** | **Trương Tấn Duy** *(Nhóm trưởng)* | `hardware` | [`hardware/`](./hardware/pcb/README.md) | [01_HARDWARE_CONTROL_SPEC.md](./docs/SPECS/specs%20for%20human/01_HARDWARE_CONTROL_SPEC.md), [firmware/modules/README.md](./firmware/modules/README.md) |
| **3. Lập trình Nhúng (`ESP32-S3`)** | **Lê Quý Thiện** | `firmware` | [`firmware/`](./firmware/modules/README.md) | [00_SYSTEM_SPEC.md](./docs/SPECS/00_SYSTEM_SPEC.md), [01_FIRMWARE_CONTEXT.md](./docs/SPECS/specs%20for%20AI/01_FIRMWARE_CONTEXT.md), [02_MQTT_SCHEMA_AND_HASH.md](./docs/SPECS/specs%20for%20AI/02_MQTT_SCHEMA_AND_HASH.md) |
| **4. Backend, DB & Blockchain** | **Trần Trọng Nhân** | `backend` | [`app_web/backend/`](./app_web/backend/README.md) | [02_MQTT_SCHEMA_AND_HASH.md](./docs/SPECS/specs%20for%20AI/02_MQTT_SCHEMA_AND_HASH.md), [04_APP_WEB_CONTRACT.md](./docs/SPECS/specs%20for%20AI/04_APP_WEB_CONTRACT.md), [03_WEB_API_BLOCKCHAIN_SPEC.md](./docs/SPECS/specs%20for%20human/03_WEB_API_BLOCKCHAIN_SPEC.md) |
| **5. Frontend Web/Mobile + QA** | **Võ Thanh Thư** *(Nhóm phó)* | `frontend` | [`app_web/frontend/`](./app_web/frontend/README.md), `docs/` | [04_APP_WEB_CONTRACT.md](./docs/SPECS/specs%20for%20AI/04_APP_WEB_CONTRACT.md), [05_APP_SETUP_AND_FLUTTER_CONTEXT.md](./docs/SPECS/specs%20for%20AI/05_APP_SETUP_AND_FLUTTER_CONTEXT.md), [04_SIMULATION_TEST_SPEC.md](./docs/SPECS/specs%20for%20human/04_SIMULATION_TEST_SPEC.md) |

---

## 2. Cấu trúc thư mục Repository

```text
Thung_Lanh/
├── NOTICE/                 # [QUAN TRỌNG] Lưu ý kỹ thuật & các điểm chờ chốt SPECS trước khi sửa chuẩn
├── docs/
│   ├── NGUYEN_LY_HOAT_DONG.md                  # Tài liệu nguyên lý vận hành thực tế & phiếu yêu cầu
│   ├── BAO_CAO_GIUA_KI_DO_AN_1_NHOM_32.docx    # Báo cáo giữa kỳ
│   ├── diagrams/                               # 10 sơ đồ khối kiến trúc, mạch nguồn, FSM
│   └── SPECS/                                  # Nguồn chuẩn kỹ thuật duy nhất (Single Source of Truth)
│       ├── 00_SYSTEM_SPEC.md                   # Đặc tả Mẹ (Enums, đơn vị, giới hạn an toàn)
│       ├── specs for human/                    # Đặc tả chi tiết cho thành viên đọc, làm mạch & viết báo cáo
│       └── specs for AI/                       # Đặc tả cô đọng để nạp trực tiếp vào AI Coding Agent
├── mechanical/             # Bản vẽ kết cấu thùng PU 6–8L, bố trí tản nhiệt Peltier, đá gel, chống cầu nhiệt
├── hardware/
│   ├── about/              # Thuyết minh tính toán mạch driver BTS7960, còi BJT S8050, UPS IP5306
│   ├── fritzing part/      # Thư viện linh kiện Fritzing (.fzpz, .fzb)
│   ├── main/ & sub/        # Sơ đồ đấu nối tổng và 4 khối mạch con (.fzz, .png)
│   └── pcb/                # Sơ đồ nguyên lý, Layout PCB Carrier Board 2 lớp & file Gerber đặt mạch
├── firmware/
│   └── modules/            # Quy hoạch 22 chân GPIO ESP32-S3 N16R8 & 12 module kiểm thử độc lập
├── app_web/
│   ├── simulator/          # Bộ giả lập ESP32-S3 (kèm MQTT Broker cổng 1883 + UI TFT ảo cổng 4099)
│   ├── backend/            # MQTT Ingest, REST/WebSocket API, Database & Smart Contract Blockchain
│   └── frontend/           # Web Dashboard 2 chiều, Mobile QR Check-in GPS & Blockchain Verifier
├── BOM.xlsx                # Danh mục linh kiện & vật tư (Bill of Materials)
└── PHAN_CONG.md            # Bảng phân công nhiệm vụ & các mốc tiến độ né Tết Nguyên Đán 2027
```

---

## 3. Chạy nhanh Bộ Giả Lập (`ColdBox Simulator`) cho nhóm Phần mềm

Nhóm Backend (`backend`) và Frontend (`frontend`) **không cần đợi mạch phần cứng** — chạy ngay thùng lạnh ảo giống hệt `ESP32-S3` thật:

```powershell
cd app_web/simulator
npm install
npm start
```

- **Giao diện màn hình TFT `2.4"` ảo + Mã QR + Bảng tiêm 8 kịch bản lỗi:** `http://localhost:4099`
- **MQTT Broker tích hợp sẵn:** `mqtt://localhost:1883`
- **Chạy kiểm thử tự động (Golden Hash Vectors + State Machine + E2E Sync):** `npm test`

---

## 4. Quy tắc làm việc với Git & Bảo mật

1. **Làm đúng nhánh được giao:**
   ```bash
   git fetch origin
   git checkout <ten-nhanh-cua-ban>   # mechanical | hardware | firmware | backend | frontend
   git merge origin/main              # Luôn kéo cập nhật mới nhất từ main trước khi làm
   ```
2. **Tuyệt đối KHÔNG commit biến môi trường & khóa bí mật:** Không đưa `.env`, `PRIVATE_KEY` ví Blockchain Testnet, mật khẩu Wi-Fi cá nhân hoặc thư mục `node_modules/`, `.pio/` lên Git. Luôn tạo file mẫu `.env.example` (để trống giá trị nhạy cảm).
3. **Dùng AI viết code đúng chuẩn:** Khi dùng AI hỗ trợ sinh code, **bắt buộc đính kèm file tương ứng trong `docs/SPECS/specs for AI/`** để không bị lệch tên trường JSON, mã lỗi hay công thức băm `SHA-256`.
4. **Không tự ý sửa `docs/SPECS/`:** Mọi đề xuất thay đổi chân GPIO, giới hạn ngưỡng hoặc JSON Schema phải thông qua Nhóm trưởng (**Trương Tấn Duy**) để cập nhật đồng bộ trên nhánh `main`.
