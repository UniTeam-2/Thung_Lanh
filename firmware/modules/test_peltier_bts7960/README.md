# Test cụm làm lạnh Sò Peltier (`TEC1-12706`) + Driver `BTS7960` + Quạt tản nhiệt

## 1. Tên module
`test_peltier_bts7960` — Kiểm thử mạch công suất cầu H `BTS7960`, sò nóng lạnh `TEC1-12706` và cụm tản nhiệt 2 mặt kèm quạt `12V`.

## 2. Chức năng
* Kiểm tra điều khiển công suất sò Peltier bằng xung PWM qua mạch cầu H `BTS7960 43A`.
* Kiểm tra chân cho phép / ngắt khẩn cấp `R_EN` & `L_EN` (Fail-Safe đưa về `LOW` lập tức cắt dòng qua sò).
* Xác nhận đúng chiều mặt lạnh (áp vào buồng lạnh) và mặt nóng (áp vào khối nhôm tản nhiệt lớn bên ngoài).
* Kiểm tra nhiệt độ tản nhiệt của `BTS7960`, độ ổn định nguồn `12V` và hiệu quả quạt khi chạy tải liên tục `5–6A` (~30 phút).
* Sẵn sàng cả 2 chế độ: làm lạnh 1 chiều (`RPWM`) và tùy chọn đảo chiều sưởi/xả đá (`LPWM` có giới hạn công suất & dead-time).

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Mạch công suất cầu H `BTS7960 43A`.
* Sò nóng lạnh `TEC1-12706` (`12V - 6A`, hoặc bản `TEC1-12706 SR`).
* Bộ tản nhiệt sò Peltier: khối nhôm lớn mặt nóng + quạt `12V (9×9cm)` + nhôm mặt lạnh + quạt `12V (4×4cm)` + đệm xốp cách nhiệt.
* Keo tản nhiệt `HY510`.
* Nguồn tổ ong `12V - 15A` + cầu chì `10A` + dây điện tải lớn `16–18 AWG`.
* Tụ lọc nguồn `1000µF/25V` gần ngõ vào `B+/B-` của `BTS7960` và diode `1N5819` mắc ngược song song quạt chống xung cảm ứng.
* *(Tùy chọn)* Kênh MOSFET cách ly `PC817 + IRLZ44N` nếu cần đóng/ngắt riêng quạt mặt lạnh.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Giao thức / Chiều | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 15` | `PELTIER_EN` | Output (Digital) | Nối chung `R_EN` và `L_EN` của `BTS7960` (`HIGH` = chạy, `LOW` = ngắt khẩn cấp). |
| `GPIO 16` | `PELTIER_RPWM` | Output (`LEDC PWM`) | Xung PWM chiều **Làm lạnh (Cooling)**. |
| `GPIO 17` | `PELTIER_LPWM` | Output (`LEDC PWM`) | Xung PWM chiều **Sưởi / Xả đá (Heating)** — luôn bằng `0` khi làm lạnh. |
| `GPIO 2` | `PIN_FAN_CTRL` *(dự phòng)* | Output (Digital / PWM) | Dự phòng điều khiển quạt `12V` mặt lạnh qua `PC817 + IRLZ44N`. |

* Cấp chân **`VCC`** logic của `BTS7960` bằng **`3.3V`** từ `ESP32-S3` (đồng mức an toàn cho GPIO) và nối chung **`GND`** tín hiệu.
* Phía động lực: `B+/B-` nối nguồn `12V - 15A` (qua cầu chì `10A`), `M+/M-` nối 2 dây sò `TEC1-12706`.

## 5. Lưu ý đấu nối & kiểm thử
* **Tuyệt đối không cấp điện quá `3 giây`** cho sò Peltier khi chưa kẹp đủ khối nhôm tản nhiệt 2 mặt, keo tản nhiệt `HY510` và chưa bật quạt tản nhiệt.
* **Bắt buộc đi dây `16–18 AWG`** cho đường dòng lớn `12V / 6A`; tuyệt đối không dùng dây cắm Dupont mỏng.
* **Không bao giờ cấp đồng thời `RPWM > 0` và `LPWM > 0`.**
* Khi đảo chiều (nếu dùng sau này): bắt buộc có `Dead-time` tối thiểu `30–60 giây` trước khi đảo chiều, tăng PWM dần (`Soft-start`), giới hạn cứng chiều Sưởi `LPWM <= 25%–35%` và chừa vùng chết quanh setpoint.
* Nếu dùng bản `BTS7960` phổ thông, theo dõi kỹ độ nóng của tản nhiệt nhôm và bổ sung tụ `1000µF/25V` sát ngõ vào `12V`.
