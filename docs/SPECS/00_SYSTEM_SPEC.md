# ĐẶC TẢ HỆ THỐNG TỔNG THỂ (MASTER SPEC) — THÙNG LẠNH THÔNG MINH IoT

- **Phiên bản:** `v1.1.0`
- **Ngày cập nhật:** `2026-12-26`
- **Đề tài:** Thiết kế mô hình thùng lạnh giám sát và ổn định nhiệt độ, độ ẩm ứng dụng công nghệ IoT (Nhóm 32 — Đồ án 1).
- **Nền tảng mục tiêu:** `ESP32-S3-DevKitC-1 N16R8` (`16MB Flash`, `8MB OPI PSRAM`) + `MQTT` + `Web Dashboard / QR GPS` + `Blockchain Testnet`.
- **Tài liệu gốc tham chiếu:**
  - Nguyên lý hoạt động & phiếu yêu cầu: [NGUYEN_LY_HOAT_DONG.md](../NGUYEN_LY_HOAT_DONG.md)
  - Lưu ý chờ đồng bộ đặc tả (`NOTICE`): [NOTICE/README.md](../../NOTICE/README.md)
  - Bảng phân công chân GPIO & 12 module phần cứng: [firmware/modules/README.md](../../firmware/modules/README.md)

---

## 1. Mục đích & Cấu trúc cây Đặc tả

File này là **Đặc tả Mẹ (Single Source of Truth)** chứa các quy ước chung, từ điển trạng thái, mã lỗi và giới hạn an toàn áp dụng thống nhất cho cả **5 vai trò** (Cơ khí, Điện/PCB, Nhúng, Backend/Blockchain, Frontend/QA) và cho **Bộ mô phỏng (Simulator)**.

Các đặc tả chi tiết được tách thành **2 nhánh thư mục** theo đối tượng sử dụng:

```text
docs/SPECS/
├── 00_SYSTEM_SPEC.md          # Đặc tả Mẹ (file này — chuẩn chung duy nhất)
├── specs for human/           # Đặc tả con cho thành viên nhóm đọc, thiết kế, tính KPI & viết báo cáo
│   ├── README.md
│   ├── 01_HARDWARE_CONTROL_SPEC.md
│   ├── 02_MQTT_HASH_SPEC.md
│   ├── 03_WEB_API_BLOCKCHAIN_SPEC.md
│   └── 04_SIMULATION_TEST_SPEC.md
└── specs for AI/              # Đặc tả con cô đọng, chuẩn máy đọc / prompt context cho AI coding
    ├── README.md
    ├── 01_FIRMWARE_CONTEXT.md
    ├── 02_MQTT_SCHEMA_AND_HASH.md
    ├── 03_SIMULATOR_CONTRACT.md
    ├── 04_APP_WEB_CONTRACT.md
    └── 05_APP_SETUP_AND_FLUTTER_CONTEXT.md
```

> **Nguyên tắc chống lệch chuẩn:** Mọi hằng số, enum, đơn vị đo và ngưỡng an toàn cốt lõi **chỉ định nghĩa tại file Mẹ này**. Các đặc tả con trong `specs for human/` và `specs for AI/` chỉ tham chiếu lại và mở rộng chi tiết theo đúng hợp đồng giao tiếp.

---

## 2. Kiến trúc hệ thống & Luồng dữ liệu tổng thể

```mermaid
flowchart LR
    subgraph BOX["Thiết bị / Simulator (ESP32-S3 N16R8)"]
        IN["Đầu vào: SHT30, DS18B20, MC-38 NC,<br/>Sense 12V, 4 Nút nhấn"] --> CORE["Fail-Safe -> Hysteresis/PID<br/>-> SHA-256 Hash Chain + LittleFS"]
        CORE --> OUT["Đầu ra: BTS7960 (Peltier),<br/>Tạo ẩm 5V, TFT+QR, Còi/LED"]
    end

    subgraph NET["Hạ tầng Truyền thông & Dữ liệu"]
        MQTT["MQTT Broker<br/>(Telemetry / Event / Sync / Cmd / Status)"]
        BE["Backend API & Database"]
        BC["Blockchain Testnet<br/>(Anchor Hash / Merkle Root)"]
    end

    subgraph CLIENT["Ứng dụng Người dùng"]
        WEB["Web Dashboard 2 chiều<br/>(Biểu đồ, So sánh PID/Hyst, CSV)"]
        QR["Web Mobile QR<br/>(Check-in GPS & Verify Blockchain)"]
    end

    CORE <-->|"Wi-Fi / 4G"| MQTT
    MQTT <--> BE
    BE <--> BC
    BE <--> WEB
    BE <--> QR
    OUT -.->|"Quét mã QR"| QR
```

---

## 3. Quy ước định danh, Đơn vị & Kiểu dữ liệu dùng chung

| Đại lượng / Trường                   | Kiểu dữ liệu |      Đơn vị / Định dạng      | Quy ước bắt buộc                                                                                     |
| :----------------------------------- | :----------- | :--------------------------: | :--------------------------------------------------------------------------------------------------- |
| `box_id`                             | `string`     |         `BOX_N32_XX`         | Ví dụ `BOX_N32_01` (viết hoa, không dấu, không khoảng trắng).                                        |
| `seq`                                | `uint32`     |      Số nguyên tăng dần      | Bắt đầu từ `1`, tăng đều `1` cho mỗi bản ghi vào Hash Chain, phục hồi từ `LittleFS` sau reboot.      |
| `ts`                                 | `uint64`     | Unix Timestamp (`giây`, UTC) | Đồng bộ qua `NTP`. Nếu chưa có `NTP` khi boot offline, gắn cờ `ts_synced: false` và dùng uptime tạm. |
| `t_box`, `t_hot`, `t_set`            | `float`      |             `°C`             | Làm tròn **2 chữ số thập phân** (`.2f`) khi băm `SHA-256` và truyền JSON.                            |
| `rh_box`, `rh_set`                   | `float`      |    `%RH` (`0.00..100.00`)    | Làm tròn **2 chữ số thập phân** (`.2f`) khi băm `SHA-256`.                                           |
| `rpwm`, `lpwm`                       | `uint8`      |     `0..255` (8-bit PWM)     | **Bất biến an toàn:** Không bao giờ có đồng thời `rpwm > 0` và `lpwm > 0`.                           |
| `door_open`, `pwr_12v`, `humidifier` | `boolean`    |        `true / false`        | Khi băm chuỗi Canonical `SHA-256`, mã hóa thành `1` (`true`) hoặc `0` (`false`).                     |

---

## 4. Từ điển Trạng thái & Mã sự cố chuẩn (Enums)

### 4.1. Trạng thái máy điều khiển (`SystemState`)

| Giá trị (`state`) | Ý nghĩa | Hành vi tải công suất |
| :--- | :--- | :--- |
| `INIT` | Đang khởi tạo phần cứng, đọc `NVS`, phục hồi `LittleFS` Hash Chain | Khóa toàn bộ tải (`EN=LOW`, `HUM=LOW`). |
| `NORMAL_CONTROL` | Vận hành bình thường theo thuật toán đang chọn (`HYSTERESIS` / `PID`) | Điều khiển vòng kín bình thường. |
| `DOOR_OPEN_HOLD` | Nắp thùng đang mở vượt thời gian đệm (`> 3s`) | Tắt tạo ẩm (`HUM=LOW`), tắt quạt lạnh (nếu có), cảnh báo còi; mở `> 30s` hạ/ngắt Peltier. |
| `UPS_BATTERY_MODE` | Mất nguồn `12V`, hệ thống đang chạy bằng pin `18650` qua `IP5306` | Khóa cứng `PELTIER_EN=LOW`, `HUM=LOW`, giảm sáng `TFT_BL`, giãn chu kỳ MQTT `10–15s`. |
| `FAULT_FAILSAFE` | Xảy ra sự cố cảm biến hoặc quá nhiệt mặt nóng | Ngắt khẩn cấp toàn bộ tải (`EN=LOW`, `RPWM=0`, `LPWM=0`, `HUM=LOW`), hú còi sự cố. |

### 4.2. Chế độ điều khiển (`ControlMode`) & Nguồn cấu hình (`CommandSource`)

- **`ControlMode`:** `HYSTERESIS` | `PID`
- **`CommandSource`:** `LOCAL_BTN` (4 nút nhấn trên thùng) | `WEB_CMD` (lệnh từ Web Dashboard) | `SYSTEM_FAILSAFE` (hệ thống tự can thiệp)

### 4.3. Bảng mã Cảnh báo & Sự cố (`AlarmCode`)

| Mã (`alarm_code`) | Mức độ | Điều kiện kích hoạt |
| :--- | :---: | :--- |
| `NONE` | Info | Hệ thống hoạt động bình thường. |
| `DOOR_OPEN_TOO_LONG` | Warning | `GPIO 5 == HIGH` liên tục vượt quá ngưỡng cảnh báo mở nắp (mặc định `> 10s`). |
| `TEMP_OUT_OF_RANGE` | Warning | $|T_{\text{box}} - T_{\text{set}}| > 2.0^\circ\text{C}$ sau khi đã qua giai đoạn kéo nhiệt ban đầu. |
| `HUM_OUT_OF_RANGE` | Warning | $|RH_{\text{box}} - RH_{\text{set}}| > 10.0\%$ kéo dài. |
| `POWER_LOSS_12V` | Critical | `GPIO 1 == LOW` (mất nguồn tổ ong `12V`, chuyển sang UPS `IP5306`). |
| `ERR_SHT30_LOST` | Fault | Mất kết nối I2C / lỗi CRC / trả về `NaN` quá `3` chu kỳ liên tiếp. |
| `ERR_DS18B20_LOST` | Fault | Đầu dò `DS18B20` trả về `-127.0°C` hoặc lỗi đọc quá `3` chu kỳ liên tiếp. |
| `ERR_HOT_OVERHEAT` | Fault | Nhiệt độ mặt nóng $T_{\text{hot}} \ge 65.0^\circ\text{C}$ (chỉ thoát lỗi khi $T_{\text{hot}} \le 50.0^\circ\text{C}$). |

### 4.4. Loại bản tin (`MessageType`)

- `TELEMETRY` — Bản tin đo lường định kỳ.
- `EVENT` — Sự kiện tức thời (`DOOR_OPEN`, `DOOR_CLOSE`, `POWER_LOSS`, `POWER_RESTORED`, `FAULT_TRIGGERED`, `FAULT_CLEARED`, `CONFIG_CHANGED`).
- `SYNC` — Bản tin đồng bộ bù dữ liệu từ `LittleFS` sau khi mất mạng.

---

## 5. Tham số vận hành & Giới hạn an toàn mặc định

| Tham số                                  |          Giá trị mặc định          |        Giới hạn cho phép (Clamp)         | Ghi chú                                      |
| :--------------------------------------- | :--------------------------------: | :--------------------------------------: | :------------------------------------------- |
| Ngưỡng nhiệt đặt (`t_set`)               | `5.0°C` *(hoặc `15.0°C` khi test)* |             `[2.0, 25.0]°C`              | Kiểm tra chặn biên ở cả Firmware và Web.     |
| Ngưỡng ẩm đặt (`rh_set`)                 |              `65.0%`               |             `[40.0, 80.0]%`              | Tránh đặt quá cao gây đọng sương.            |
| Nửa dải trễ nhiệt (`hyst_t`)             |              `0.5°C`               |              `[0.2, 2.0]°C`              | Dùng cho chế độ `HYSTERESIS`.                |
| Nửa dải trễ ẩm (`hyst_rh`)               |               `3.0%`               |              `[1.0, 10.0]%`              | Kết hợp phun ngắt quãng (Burst).             |
| Ngắt quá nhiệt mặt nóng (`t_hot_max`)    |              `65.0°C`              |       Cố định an toàn (`<= 70°C`)        | Vùng trễ phục hồi: `t_hot_recover = 50.0°C`. |
| Trần ẩm chống đọng sương (`rh_max_safe`) |              `85.0%`               |             Cố định an toàn              | Vượt mức này khóa cứng bộ tạo ẩm.            |
| Chu kỳ lấy mẫu điều khiển (`Ts`)         |             `1000 ms`              |              `500–2000 ms`               | Vòng lặp nút nhấn / cửa chạy nhanh `20 ms`.  |
| Chu kỳ gửi MQTT (`Online / UPS`)         |           `2 s` / `10 s`           |                 `1–60 s`                 | Giãn chu kỳ khi chạy pin UPS `IP5306`.       |
| Khóa đảo chiều Sưởi (`LPWM`)             |         `0` (Tắt mặc định)         | Nếu bật: `<= 75/255`, `Dead-time >= 30s` | Bảo vệ chống sốc nhiệt sò `TEC1-12706`.      |

---

## 6. Ràng buộc phần cứng cứng nhắc (Hardware Invariants)

1. **Chân cấm tuyệt đối trên `ESP32-S3 N16R8`:** Không dùng `GPIO 35, 36, 37` (chiếm bởi OPI PSRAM 8MB), tránh Strapping `GPIO 0, 3, 45, 46`, Native USB `GPIO 19, 20`, UART0 `GPIO 43, 44`.
2. **Tách nhánh nguồn UPS:** Bộ tạo ẩm `5V` lấy trực tiếp từ `Mini560 5V`, **không** qua ngõ ra `OUT-5V` của `IP5306`.
3. **Ghi Flash an toàn (`LittleFS`):** Luôn ghi trọn 1 dòng JSONL → `flush()` → `close()`; khi khởi động phải bỏ qua dòng bị cụt (nếu có) và nối tiếp đúng `seq` + `last_hash`.

---

## 7. Quy trình cập nhật & Lịch sử phiên bản (Changelog)

- Khi cần thay đổi **hợp đồng dữ liệu (MQTT/API/Hash)** hoặc **giới hạn an toàn**, bắt buộc cập nhật `00_SYSTEM_SPEC.md` trước, tăng số phiên bản và đồng bộ sang cả 2 nhánh `specs for human/` và `specs for AI/`.

| Phiên bản | Ngày | Nội dung thay đổi |
| :---: | :---: | :--- |
| `v1.0.0` | `2026-12-24` | Khởi tạo Đặc tả Mẹ (`00_SYSTEM_SPEC.md`) và phân tách 2 thư mục `specs for human/` và `specs for AI/`. |
| `v1.1.0` | `2026-12-26` | Hoàn thiện trọn bộ 8 Đặc tả Con (`4` file trong `specs for human/` kèm Ma trận KPI 5 vai trò + `4` file hợp đồng kỹ thuật trong `specs for AI/`). |
