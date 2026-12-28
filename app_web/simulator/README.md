# ColdBox Digital Twin Simulator (`ESP32-S3 N16R8` Twin — Nhóm 32)

Bộ giả lập phần cứng, động lực học nhiệt–ẩm, chuỗi băm `SHA-256` (`LittleFS` + `NVS`) và giao thức `MQTT` tuân thủ 100% đặc tả:
- Đặc tả Mẹ: [00_SYSTEM_SPEC.md](../../docs/SPECS/00_SYSTEM_SPEC.md)
- Hợp đồng MQTT & Hash Chain: [02_MQTT_SCHEMA_AND_HASH.md](../../docs/SPECS/specs%20for%20AI/02_MQTT_SCHEMA_AND_HASH.md)
- Hợp đồng Simulator: [03_SIMULATOR_CONTRACT.md](../../docs/SPECS/specs%20for%20AI/03_SIMULATOR_CONTRACT.md)

> **Đặc biệt tiện cho nhóm Phần mềm:** Simulator tích hợp sẵn **Embedded MQTT Broker (`Aedes` trên cổng `1883`)** tự động bật khi máy bạn chưa cài Mosquitto, kèm **Giao diện Mô phỏng Trực quan (Màn hình TFT 2.4" + Mã QR quét được thật + Bảng tiêm lỗi)** tại `http://localhost:4099`.

---

## 1. Khởi chạy nhanh (30 giây)

```powershell
cd D:\A.DoAn1\Thung_Lanh\app_web\simulator
npm install
npm start
```

- Mở trình duyệt vào **`http://localhost:4099`** để xem màn hình `TFT 2.4" (320×240)` ảo, quét thử mã QR động bằng điện thoại, bấm 4 nút cứng (`MODE / UP / DOWN / OK`) và tiêm 8 kịch bản sự cố.
- Backend của Vai trò 4 kết nối thẳng vào **`mqtt://localhost:1883`** (hoặc trỏ cả Simulator và Backend lên Cloud Broker qua biến `MQTT_URL`).

### Chạy kiểm thử tự động (Unit + E2E Test)
```powershell
npm test
```

---

## 2. Tham số cấu hình (CLI Flags hoặc Biến môi trường)

| CLI Flag | Biến môi trường | Mặc định | Ý nghĩa |
| :--- | :--- | :--- | :--- |
| `--box-id=BOX_N32_01` | `BOX_ID` | `BOX_N32_01` | Mã định danh thùng lạnh |
| `--mqtt-url=mqtt://...` | `MQTT_URL` | `mqtt://localhost:1883` | Địa chỉ MQTT Broker (Mosquitto / EMQX / Embedded) |
| `--time-warp=5` | `TIME_WARP` | `1` (`1`, `5`, `10`) | Hệ số tua nhanh thời gian mô phỏng (`10x` = 10 phút vật lý chỉ mất 1 phút thật) |
| `--scenario=SCEN_01` | `SCENARIO` | *(Trống — Manual)* | Tự chạy ngay 1 trong 8 kịch bản khi khởi động |
| `--port=4099` | `SIM_PORT` | `4099` | Cổng mở giao diện Web Control Panel & REST API tiêm lỗi |
| `--embed-broker` / `--no-embed-broker` | `EMBED_BROKER` | `auto` | `auto`: tự bật Broker nội bộ nếu cổng `1883` chưa có Mosquitto |
| — | `WEB_BASE_URL` | `http://localhost:5173` | Domain gốc nhúng vào mã QR trên màn hình TFT (`/qr?box=...&seq=...&h=...`) |
| — | `BACKEND_URL` | `http://localhost:3000` | Địa chỉ Backend để `SCEN_08` gọi test `/api/v1/debug/tamper` & `/verify` |
| — | `STATE_DIR` | `./.sim_storage/BOX_N32_01` | Thư mục giả lập `NVS (nvs.json)` & phân vùng `LittleFS (logs/seg_XXXXX.jsonl)` |

---

## 3. Các lệnh CLI Tương tác (`sim>`) & REST API Điều khiển

Gõ trực tiếp trên cửa sổ terminal đang chạy `npm start` (hoặc gửi `POST http://localhost:4099/sim/command` với body `{"command": "..."}`):

- `door open` | `door close` — Mở / đóng nắp thùng (`>3s` tắt ẩm, `>10s` cảnh báo `DOOR_OPEN_TOO_LONG`, `>30s` hạ `RPWM <= 80`).
- `power off` | `power on` — Rút / cắm nguồn tổ ong `12V` (chuyển sang `UPS_BATTERY_MODE`, ngắt tải, giãn MQTT `10s`).
- `fault sht30 on|off` — Đứt dây cảm biến `SHT30` (`-999.00`, khóa `FAULT_FAILSAFE` sau 3 chu kỳ).
- `fault ds18b20 on|off` — Đứt đầu dò mặt nóng `DS18B20` (`-127.00`, khóa `FAULT_FAILSAFE` sau 3 chu kỳ).
- `fault fan on|off` — Kẹt quạt tản nhiệt mặt nóng (nhiệt leo vượt `65.0°C` kích hoạt `ERR_HOT_OVERHEAT`, khóa đến khi nguội `<= 50.0°C`).
- `net offline` | `net online` — Ngắt / nối Wi-Fi (kích hoạt LWT `online: false`, lưu nối tiếp vào `.jsonl`, tự đẩy lô `/sync` 10 bản ghi/gói khi có mạng lại).
- `mock-ack on|off` — Tự sinh `/sync_ack` nội bộ khi bạn muốn test luồng xả hàng đợi `/sync` mà chưa chạy Backend.
- `mode pid|hysteresis|toggle` — Đổi thuật toán điều khiển.
- `set <t_set> [rh_set]` — Đổi ngưỡng đặt tại chỗ (`LOCAL_BTN`).
- `warp 1|5|10` — Đổi tốc độ Time-Warp ngay khi đang chạy.
- `qr` — In URL mã QR hiện tại của thùng.
- `scenario SCEN_01` .. `scenario SCEN_08` — Chạy tự động 8 kịch bản nghiệm thu chuẩn.
- `tamper-test` — Chạy kiểm định phát hiện sửa trộm chuỗi Hash.
- `reset` — Xóa sạch `NVS` và `LittleFS` về lại `seq = 0`.
