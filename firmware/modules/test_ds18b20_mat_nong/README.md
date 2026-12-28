# Test cảm biến nhiệt độ bảo vệ mặt nóng sò Peltier (`DS18B20`)

## 1. Tên module
`test_ds18b20_mat_nong` — Kiểm thử cảm biến nhiệt độ đầu dò inox chống nước `DS18B20`.

## 2. Chức năng
* Kiểm tra giao tiếp 1-Wire và đọc địa chỉ / giá trị nhiệt độ (°C) từ đầu dò `DS18B20`.
* Giám sát nhiệt độ khối nhôm tản nhiệt mặt nóng sò Peltier khi vận hành.
* Kiểm thử phát hiện đứt dây / mất cảm biến (giá trị lỗi `-127°C`) và kích hoạt ngưỡng cảnh báo quá nhiệt (ví dụ `> 65–70°C`) để tự động ngắt sò khi quạt hỏng.

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Cảm biến nhiệt độ `DS18B20` đầu dò inox chống nước (dây dài `1m`).
* Điện trở kéo lên (pull-up) `4.7kΩ`.
* Keo tản nhiệt `HY510` (dùng khi áp sát đầu dò vào khối nhôm mặt nóng).
* Breadboard & dây cắm Dupont.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Giao thức / Chiều | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 4` | `PIN_DS18B20_DATA` | 1-Wire (Bidirectional) | Đường dữ liệu `DS18B20`, mắc điện trở kéo lên `4.7kΩ` giữa `GPIO 4` và `3.3V`. |

* Nguồn cấp cho đầu dò `DS18B20`: `3.3V` và `GND` từ `ESP32-S3`.

## 5. Lưu ý đấu nối & kiểm thử
* **Bắt buộc** có điện trở kéo lên `4.7kΩ` giữa chân `DATA` và `3.3V` (nếu thiếu sẽ đọc lỗi `-127°C`).
* Kiểm tra lại thứ tự màu dây của lô đầu dò chống nước thực tế trước khi cấp nguồn (phổ biến: **Đỏ = VCC**, **Đen = GND**, **Vàng/Trắng = DATA**).
* Khi gắn thực tế lên khối nhôm mặt nóng, bôi keo tản nhiệt `HY510` để truyền nhiệt nhanh và chính xác.
* Test kịch bản quá nhiệt bằng cách làm ấm nhẹ đầu dò (cốc nước ấm) và test rút dây `DATA` để xác nhận phát hiện lỗi tức thời.
