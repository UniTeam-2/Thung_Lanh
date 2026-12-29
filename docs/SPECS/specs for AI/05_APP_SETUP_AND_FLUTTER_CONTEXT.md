# AI CODING CONTEXT — LOCAL APP SETUP MODE (LONG-PRESS MODE) & WEB-TO-FLUTTER ROADMAP

- **Spec-Ref:** `00_SYSTEM_SPEC.md v1.1.0`
- **Firmware-Ref:** `specs for AI/01_FIRMWARE_CONTEXT.md`
- **Web-Contract-Ref:** `specs for AI/04_APP_WEB_CONTRACT.md`
- **Scope:** Cơ chế kích hoạt cấu hình qua điện thoại bằng phím `MODE` (`GPIO 39`) trên `ESP32-S3 N16R8`, lộ trình xây dựng **Web App trước → Flutter APK (Android) sau**, và quy chuẩn tách code để AI dịch tự động từ Web sang Flutter.

---

## 1. Kiến trúc 2 Giai đoạn (Web-First → Flutter APK)

| Giai đoạn | Kênh giao tiếp cấu hình | Mục tiêu & Phạm vi | Ràng buộc |
| :--- | :--- | :--- | :--- |
| **Phase 1 (Bắt buộc — Chốt lõi)** | **Web App** (PC/iOS/Android) + **Wi-Fi SoftAP Captive Portal** trên `ESP32-S3` | Hoàn thành 100% tính năng đồ án (`/dashboard`, `/qr`, `/trace/:boxId`) + đổi Wi-Fi / chỉnh ngưỡng tại hiện trường qua trình duyệt mà không cần cài App. | Phải chạy được trên cả **iOS Safari** và **Android Chrome**. |
| **Phase 2 (Mở rộng — Sau khi Web chạy ổn)** | **Flutter Android App (`.apk`)** + **BLE 5.0 GATT** trên `ESP32-S3` | Tận dụng tài nguyên Web App (dùng AI chuyển sang Dart/Flutter) để thêm cấu hình **BLE 5.0** không làm ngắt Wi-Fi/4G điện thoại và lấy GPS native không phụ thuộc HTTPS. | Chỉ build `.apk` cài trực tiếp Android; **giữ nguyên Web App** cho iPhone/Hội đồng quét QR. |

---

## 2. Đặc tả Chế độ `APP_SETUP` trên Firmware (`ESP32-S3 N16R8`)

### 2.1. Điều kiện kích hoạt & Thoát (Trigger & Exit)
- **Kích hoạt:** Người dùng nhấn giữ phím `BTN_MODE` (`GPIO 39 == LOW`) liên tục **`>= 3000 ms`** (phân biệt rõ với nhấn ngắn `< 800 ms` để chuyển mục cài đặt tại chỗ).
- **Phản hồi khi vào chế độ:** Buzzer phát `2 tiếng bíp ngắn`, màn hình `TFT 2.4"` chuyển sang giao diện `APP SETUP` hiển thị **mã QR kết nối** + tên thiết bị + đồng hồ đếm ngược Timeout.
- **Điều kiện thoát về màn hình chính:**
  1. Người dùng bấm **Lưu & Hoàn tất** từ điện thoại, HOẶC
  2. Người dùng nhấn giữ `BTN_MODE` lần nữa (`>= 2000 ms`) / bấm `BTN_OK` để hủy, HOẶC
  3. **Auto-Timeout:** Không có thao tác trong **`180 giây` (`3 phút`)** → tự động tắt SoftAP/BLE để tiết kiệm pin `UPS IP5306` và tránh hở kênh cấu hình.

### 2.2. Bất biến An toàn Bắt buộc (`MUST` / `MUST NOT`)
1. **Non-Blocking tuyệt đối:** `MUST NOT` dùng thư viện kiểu `WiFiManager` chặn `loop()`. Khi đang ở chế độ `APP_SETUP`, vòng điều khiển vòng kín (`Ts = 1000 ms`, `PID/HYSTERESIS`), giám sát `Fail-Safe` (`SHT30`, `DS18B20 >= 65.0°C`, `MC-38`), và ghi log `LittleFS + SHA-256` `MUST` tiếp tục chạy bình thường trên Core điều khiển.
2. **Bảo vệ ghi đè & Chặn biên:** Mọi tham số nhận từ SoftAP/BLE `MUST` đi qua cùng hàm `applyConfigUpdate()` với giới hạn cứng của `00_SYSTEM_SPEC.md`:
   - `t_set ∈ [2.0, 25.0] °C`
   - `rh_set ∈ [40.0, 80.0] %`
   - `mode ∈ {"HYSTERESIS", "PID"}`
3. **Toàn vẹn Chuỗi băm (`SHA-256`):** Mọi thay đổi `t_set`, `rh_set`, `mode` thực hiện trong `APP_SETUP` `MUST` lưu vào `NVS` và phát sinh ngay `1` bản ghi `EVENT` (`event_name: "CONFIG_CHANGED"`, `cmd_src: "LOCAL_BTN"` hoặc `"WEB_CMD"`) nối tiếp vào `LittleFS` Hash Chain — không được sửa ngầm bỏ qua lịch sử kiểm định.
4. **Tính độc lập module:** Code `APP_SETUP` (SoftAP Portal ở Phase 1, BLE GATT Server ở Phase 2) `MUST` đặt trong module riêng (ví dụ `setup_portal.cpp` / `ble_setup.cpp`), chỉ giao tiếp với core qua hàng đợi lệnh/struct cấu hình chung để không ảnh hưởng firmware lõi.

---

## 3. Hợp đồng Kênh Cấu hình Tại chỗ

### 3.1. Phase 1 — Wi-Fi SoftAP + Captive Portal (Chạy trên mọi điện thoại)
- Chế độ Wi-Fi: `WIFI_AP_STA` (giữ kết nối STA nếu đang có, phát thêm AP nội bộ).
- SSID mặc định: `ColdBox_{box_id}_Setup` (VD: `ColdBox_BOX_N32_01_Setup`), mật khẩu 8 ký tự (nhúng sẵn trong mã QR trên TFT).
- Mã QR hiển thị trên `TFT 2.4"`:
  ```text
  WIFI:T:WPA;S:ColdBox_BOX_N32_01_Setup;P:N32Setup;;
  ```
- Trang Web nội bộ tại `http://192.168.4.1`:
  - `GET /api/setup/status` → trả trạng thái `t_set`, `rh_set`, `mode`, `wifi_ssid`, `wifi_connected`, `box_id`.
  - `POST /api/setup/save` → nhận JSON:
    ```json
    {
      "wifi_ssid": "TenWiFi_Moi",
      "wifi_pass": "MatKhauWiFi",
      "t_set": 10.0,
      "rh_set": 65.0,
      "mode": "PID",
      "pin": "1234"
    }
    ```
  - Trả `200 OK` → lưu `NVS`, ghi `EVENT: CONFIG_CHANGED` (nếu đổi ngưỡng/mode), kết nối lại Wi-Fi STA mới và tắt SoftAP sau `2s`.

### 3.2. Phase 2 — BLE 5.0 GATT Service (Cho App Flutter Android)
- Device Name: `BOX_N32_01`
- Chỉ bật BLE Advertising khi người dùng kích hoạt `APP_SETUP` (tránh tốn RAM/pin liên tục).
- **1 GATT Service + 2 Characteristics (JSON UTF-8, MTU `>= 256`):**
  - `CHAR_STATUS_READ` (`Read | Notify`): đọc snapshot JSON hiện tại (`t_box`, `rh_box`, `t_set`, `rh_set`, `mode`, `state`, `wifi_connected`, `last_seq`).
  - `CHAR_SETUP_WRITE` (`Write | Indicate`): gửi đúng payload JSON như `POST /api/setup/save` ở Mục 3.1 để tái sử dụng chung bộ parser JSON trên `ESP32-S3`.

---

## 4. Quy chuẩn Thiết kế Web App để AI Chuyển sang Flutter (Phase 1 → Phase 2)

Khi AI sinh code cho `app_web/frontend` ở Phase 1, `MUST` tuân thủ 4 quy tắc kiến trúc sau để bước dịch sang Flutter (Dart) đạt tỷ lệ tái sử dụng tối đa:

1. **Tách biệt hoàn toàn tầng dữ liệu (`services/`):**
   - Toàn bộ REST API (`/api/v1/boxes`, `/telemetry`, `/cmd`, `/qr-context`, `/checkins`, `/verify`) và WebSocket (`/ws`) `MUST` nằm gọn trong các file thuần logic (`src/services/api.ts`, `src/services/ws.ts`) — không gọi `fetch()` trực tiếp trong component UI.
   - Mọi kiểu dữ liệu trả về định nghĩa rõ bằng TypeScript interface (`src/types/coldchain.ts`) khớp `04_APP_WEB_CONTRACT.md` → AI dịch 1-1 sang `lib/models/` và `lib/services/` của Dart/Flutter.
2. **Thiết kế Mobile-First (Khung dọc 360–430px):**
   - Dùng bố cục thẻ (Card) xếp dọc, bottom navigation hoặc tab gọn cho 3 màn hình (`/dashboard`, `/qr`, `/trace/:boxId`) để chuyển thẳng sang Flutter Widgets (`Scaffold`, `Card`, `ListView`).
3. **Chiến lược Hybrid cho App Flutter (`.apk`) để rút ngắn thời gian:**
   - **Màn hình Native Flutter:**
     1. `BleSetupScreen` (`flutter_blue_plus`): quét & kết nối BLE `ESP32-S3`, nạp Wi-Fi + cài `t_set`, `rh_set`, `mode`.
     2. `QrCheckinScreen` (`mobile_scanner` + `geolocator`): quét QR trên màn hình TFT và gửi tọa độ GPS native về `POST /api/v1/boxes/:boxId/checkins`.
   - **Màn hình Dashboard & Verify Blockchain:** Có thể dùng lại trực tiếp giao diện Web App qua `webview_flutter` (trỏ vào URL Web đã deploy) trước khi port toàn bộ biểu đồ sang Flutter native.
4. **Build & Phát hành nội bộ:**
   - Lệnh đóng gói: `flutter build apk --release` → xuất file `build/app/outputs/flutter-apk/app-release.apk` cài trực tiếp lên điện thoại Android phục vụ thực nghiệm và demo.
   - Yêu cầu quyền Android (`AndroidManifest.xml`): `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT`, `ACCESS_FINE_LOCATION`, `CAMERA`, `INTERNET`.
