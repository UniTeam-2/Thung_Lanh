# Test lưu trữ Offline (`LittleFS`), `NVS` & Chuỗi băm `SHA-256` (Hash Chain)

## 1. Tên module
`test_littlefs_hash_chain` — Kiểm thử phân vùng bộ nhớ `16MB Flash` (`LittleFS`), lưu cấu hình `NVS` và chuỗi băm `SHA-256` chống sửa đổi dữ liệu.

## 2. Chức năng
* Kiểm tra gắn (mount), dung lượng và tốc độ đọc/ghi của hệ thống tệp `LittleFS` trên **`16MB Flash`** và kiểm tra nhận đủ **`8MB OPI PSRAM`** (không cần module thẻ SD).
* Kiểm thử lưu/đọc cấu hình bền vững trong `NVS (Preferences)` (`setpoint_temp`, `setpoint_hum`, chế độ `HYSTERESIS / PID`) qua mỗi lần reboot hoặc mất nguồn.
* Kiểm thử tạo chuỗi băm **`SHA-256` (Hash Chain)** nối tiếp giữa các bản ghi telemetry và sự kiện mở nắp bằng tăng tốc phần cứng của `ESP32-S3`.
* Kiểm thử phục hồi **`last_hash` và `seq`** từ bản ghi hợp lệ cuối cùng trong `LittleFS` khi khởi động lại (xử lý an toàn, bỏ qua dòng JSON bị cắt nửa chừng do sập nguồn đột ngột).
* Kiểm thử cơ chế đệm **Offline Store-and-Forward** và giả lập sửa 1 ký tự/dòng dữ liệu để chứng minh phát hiện được hành vi can thiệp.

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8` (tận dụng `16MB Flash`, `8MB OPI PSRAM` và bộ tăng tốc phần cứng `SHA-256` tích hợp).
* Cáp USB Type-C (nạp firmware và kiểm tra kết quả qua Serial Monitor).

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)
* **Không chiếm chân GPIO ngoại vi.**
* **Lưu ý bắt buộc:** tuyệt đối không dùng `GPIO 35, 36, 37` vì bị chiếm nội bộ bởi **OPI PSRAM (8MB)**.

## 5. Lưu ý đấu nối & kiểm thử
* Khi biên dịch (Arduino IDE / PlatformIO), cấu hình đúng **`Flash Size: 16MB`** và **`PSRAM: OPI PSRAM`**.
* Khi ghi log vào `LittleFS`, tuân thủ quy trình an toàn chống cụt file: mở file → ghi trọn 1 dòng `JSON` → `flush()` → `close()` ngay.
* Thử ngắt điện đột ngột giữa lúc đang ghi log để kiểm chứng khả năng phục hồi `last_hash` và `seq` khi cấp nguồn lại.
