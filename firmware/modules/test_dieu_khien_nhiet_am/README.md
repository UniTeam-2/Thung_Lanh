# Test vòng kín điều khiển Nhiệt độ – Độ ẩm & Bảo vệ an toàn

## 1. Tên module
`test_dieu_khien_nhiet_am` — Kiểm thử ghép vòng kín điều khiển nhiệt độ – độ ẩm (`Hysteresis` & `PID-PWM`) và các cơ chế bảo vệ **Fail-Safe**.

## 2. Chức năng
* Ghép cụm cảm biến (`SHT30` + `DS18B20`) với cụm chấp hành (`Peltier BTS7960` + `Tạo ẩm siêu âm`) thành vòng điều khiển kín hoàn chỉnh.
* Kiểm thử và so sánh 2 thuật toán điều khiển:
  * **ON/OFF có vùng trễ (Hysteresis)**.
  * **PID điều khiển xung PWM** cho sò Peltier.
* Thu thập số liệu đường đáp ứng (thời gian xác lập, độ vọt lố, sai số xác lập, biên độ dao động) và khảo sát hiện tượng **tương tác chéo nhiệt – ẩm** (nhiệt giảm sâu làm `%RH` tự tăng, dễ đọng sương).
* Kiểm thử đầy đủ các kịch bản bảo vệ **Fail-Safe**:
  * Rút dây `SHT30` → tự ngắt cả sò Peltier và bộ tạo ẩm.
  * Giả lập quá nhiệt mặt nóng (`DS18B20` vượt ngưỡng) → tự ngắt sò Peltier (`PELTIER_EN = LOW`).
  * Nếu bật đảo chiều: áp dụng `Dead-time 30–60s`, `Soft-start`, giới hạn `LPWM <= 25%–35%` và vùng chết quanh setpoint.

## 3. Linh kiện sử dụng
Tổng hợp từ 4 module đã kiểm thử riêng lẻ:
* `ESP32-S3-DevKitC-1 N16R8`.
* Module cảm biến `SHT30 (SHT30D)` (`test_sht30_nhiet_am`).
* Cảm biến `DS18B20` đầu dò chống nước + trở `4.7kΩ` (`test_ds18b20_mat_nong`).
* Cụm `TEC1-12706` + tản nhiệt 2 mặt + 2 quạt `12V` + driver `BTS7960` (`test_peltier_bts7960`).
* Bộ tạo ẩm siêu âm `5V` + mạch cách ly `PC817 + IRLZ44N` (`test_tao_am_sieu_am`).
* Nguồn tổ ong `12V - 15A` + cầu chì `10A` + Buck `Mini560 5V`.
* Thùng giữ nhiệt cách nhiệt PU (`6L–8L`) khi chạy đo đáp ứng thực tế.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8` — dùng chung nguyên vẹn với các module đơn lẻ)

| GPIO | Tên tín hiệu | Module nguồn | Chức năng |
| :---: | :--- | :--- | :--- |
| `GPIO 8` | `I2C_SDA` | `test_sht30_nhiet_am` | Giao tiếp I2C cảm biến `SHT30`. |
| `GPIO 9` | `I2C_SCL` | `test_sht30_nhiet_am` | Giao tiếp I2C cảm biến `SHT30`. |
| `GPIO 4` | `PIN_DS18B20_DATA` | `test_ds18b20_mat_nong` | Đọc nhiệt độ bảo vệ mặt nóng sò Peltier. |
| `GPIO 15` | `PELTIER_EN` | `test_peltier_bts7960` | Bật/ngắt khẩn cấp cầu H `BTS7960`. |
| `GPIO 16` | `PELTIER_RPWM` | `test_peltier_bts7960` | PWM chiều Làm lạnh (`Cooling`). |
| `GPIO 17` | `PELTIER_LPWM` | `test_peltier_bts7960` | PWM chiều Sưởi / Xả đá (`Heating`). |
| `GPIO 18` | `PIN_HUMIDIFIER` | `test_tao_am_sieu_am` | Đóng/ngắt bộ tạo ẩm siêu âm `5V`. |

## 5. Lưu ý đấu nối & kiểm thử
* Chỉ thực hiện test vòng kín **sau khi đã test đạt từng module đơn lẻ** (`SHT30`, `DS18B20`, `BTS7960`, `Tạo ẩm`).
* Đây là bước đệm để chốt tham số `Kp, Ki, Kd`, vùng trễ Hysteresis, ngưỡng bảo vệ quá nhiệt và kiểm chứng an toàn nhiệt trước khi ghép màn hình, Wi-Fi/MQTT và Blockchain.
* Đặt mút/khay nhỏ dưới lá nhôm lạnh để hứng nước ngưng; trám kín khe hở cụm Peltier bằng keo silicon / xốp EVA để hạn chế rò nhiệt.
