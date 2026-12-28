# Test cảm biến nhiệt độ & độ ẩm buồng lạnh (`SHT30`)

## 1. Tên module
`test_sht30_nhiet_am` — Kiểm thử cảm biến nhiệt độ – độ ẩm chính xác cao `SHT30 (SHT30D)`.

## 2. Chức năng
* Kiểm tra nhận diện thiết bị và giao tiếp bus I2C với cảm biến `SHT30` (địa chỉ mặc định `0x44`).
* Đọc giá trị nhiệt độ (°C) và độ ẩm tương đối (%RH) trong buồng lạnh theo chu kỳ ổn định.
* Kiểm thử phát hiện lỗi mất kết nối / rút dây cảm biến để phục vụ cơ chế bảo vệ **Fail-Safe** (ngắt sò Peltier và bộ tạo ẩm).
* Đo đối chiếu sai số tuyệt đối / tương đối với nhiệt ẩm kế điện tử độc lập ở nhiều mức nhiệt – ẩm khác nhau.

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Module cảm biến nhiệt độ – độ ẩm `SHT30 (SHT30D)` chuẩn I2C.
* Breadboard & dây cắm Dupont.
* Nhiệt ẩm kế điện tử độc lập (ví dụ `HTC-2` / `Xiaomi Mijia 2`) để đối chiếu sai số.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Giao thức / Chiều | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 8` | `I2C_SDA` | I2C Data | Đường dữ liệu bus I2C (dùng chung được với các thiết bị I2C khác). |
| `GPIO 9` | `I2C_SCL` | I2C Clock | Đường xung nhịp bus I2C (dùng chung với `GPIO 8`). |

* Nguồn cấp cho module `SHT30`: `3.3V` và `GND` từ `ESP32-S3`.

## 5. Lưu ý đấu nối & kiểm thử
* Không dùng `DHT11`; ưu tiên đúng `SHT30` (độ chính xác `±0.2°C`, `±2%RH`).
* Khi lắp vào thùng lạnh, đặt cảm biến ở **vùng khí tuần hoàn**, **tránh luồng phun sương trực tiếp** từ bộ tạo ẩm siêu âm để không gây đọng nước và sai lệch độ ẩm.
* Thử rút dây `SDA` hoặc `SCL` khi đang chạy để xác nhận phát hiện được lỗi đọc cảm biến (`NaN` / lỗi I2C) thay vì giữ nguyên số đo cũ.
