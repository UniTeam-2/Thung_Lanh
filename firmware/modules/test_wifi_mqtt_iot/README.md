# Test kết nối Wi-Fi, đồng bộ thời gian NTP & giao tiếp MQTT 2 chiều

## 1. Tên module
`test_wifi_mqtt_iot` — Kiểm thử kết nối mạng Wi-Fi, đồng bộ giờ chuẩn `NTP` và trao đổi dữ liệu MQTT 2 chiều.

## 2. Chức năng
* Kiểm tra kết nối Wi-Fi / điểm phát sóng 4G Hotspot và cơ chế tự kết nối lại không gây nghẽn (**non-blocking reconnect**).
* Đồng bộ thời gian chuẩn qua `NTP` để gắn `timestamp` chính xác cho từng bản ghi dữ liệu và sự kiện.
* Gửi gói tin `JSON` telemetry định kỳ (nhiệt độ, độ ẩm, nhiệt độ mặt nóng, trạng thái tải, trạng thái nguồn/nắp) lên MQTT Broker.
* Nhận và áp dụng lệnh cấu hình 2 chiều từ Web Dashboard (cài ngưỡng nhiệt độ, độ ẩm, chuyển chế độ `Hysteresis` / `PID`).

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8` (Wi-Fi `2.4GHz` tích hợp sẵn).
* Cáp USB Type-C (cấp nguồn và theo dõi log Serial).
* Router Wi-Fi `2.4GHz` hoặc điện thoại phát `4G Hotspot`.
* MQTT Broker thử nghiệm (nội bộ hoặc cloud).

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)
* **Không chiếm chân GPIO ngoại vi** (sử dụng module Wi-Fi tích hợp bên trong chip).
* Theo dõi log debug qua `UART0` (`GPIO 43/44`) hoặc cổng USB.

## 5. Lưu ý đấu nối & kiểm thử
* Chốt trước đặc tả **topic & cấu trúc gói tin `JSON`** chung với nhóm Backend & Frontend để phát triển song song.
* Đảm bảo khi **mất Wi-Fi / mất kết nối Broker**, vòng lặp đọc cảm biến và điều khiển tải tuyệt đối không bị treo (`blocking`) hay bị reset do Watchdog.
* Khi chạy ở chế độ pin dự phòng (mất nguồn `12V`), giảm tần suất gửi MQTT (ví dụ `10–15s/lần`) để hạn chế dòng đỉnh Wi-Fi gây sụt áp.
