# Tài liệu Kỹ thuật: Mạch Công suất `BTS7960` điều khiển Sò Peltier (`TEC1-12706`)

Tài liệu này tổng hợp tiêu chí chọn mua, sơ đồ đấu nối logic với `ESP32-S3 N16R8` và quy tắc điều khiển 1 chiều / 2 chiều (đảo chiều làm lạnh ↔ sưởi/xả đá) cho sò nóng lạnh `TEC1-12706` (12V – 6A).

---

## 1. Lựa chọn phiên bản mạch `BTS7960 43A`

Trên thị trường (VD: Điện tử Tuyết Nga, Nshop, Thegioiic...) có 2 phân loại phổ biến:

| Phân loại | Đặc điểm nhận diện | Đánh giá cho tải `TEC1-12706` (~5–6A) |
| :--- | :--- | :--- |
| **Bản tốt (`~140k–170k`)** *(Khuyến nghị)* | Tản nhiệt nhôm dày, tụ lọc nguồn ngõ vào lớn, hỗ trợ băm xung tần số cao lên tới **`25 kHz`**. | Chạy **PID-PWM** êm, rất mát, bền bỉ khi chạy test liên tục 30–60 phút để vẽ đồ thị đáp ứng và bảo vệ đồ án. |
| **Bản phổ thông (`~90k`)** | Tản nhiệt mỏng hơn, tụ lọc nhỏ, IC loại thường. | Vẫn kéo được 1 sò ~5–6A (vì nhỏ hơn nhiều so với mức 43A danh định), nhưng cần test tải liên tục ≥ 30 phút để kiểm tra nhiệt độ tản nhiệt và bổ sung tụ lọc nguồn `1000µF/25V` gần ngõ vào `12V`. |

---

## 2. Sơ đồ đấu nối với `ESP32-S3 N16R8`

### 2.1. Phía động lực (Domino 4 chân)
* `B+` / `B-`: Nối nguồn tổ ong **`12V – 15A`** (qua cầu chì bảo vệ `10A` trên PCB, đi dây `16–18 AWG`).
* `M+` / `M-`: Nối 2 dây của sò nóng lạnh **`TEC1-12706`** (đi dây `16–18 AWG`).
  * *Lưu ý:* Kiểm tra đúng chiều làm lạnh của mặt áp vào buồng lạnh trước khi cố định dây.

### 2.2. Phía điều khiển logic (Hàng chân 8 pin)
* **`VCC`**: Cấp **`3.3V`** từ `ESP32-S3` (IC đệm `74HC244` trên `BTS7960` hoạt động tốt ở 3.3V và đồng mức logic an toàn tuyệt đối cho chân GPIO của ESP32-S3).
* **`GND`**: Nối chung mass tín hiệu với `ESP32-S3`.
* **`R_EN` và `L_EN`**: Nối chung với nhau vào **1 chân GPIO** của `ESP32-S3` để đóng/ngắt khẩn cấp toàn bộ cầu H khi xảy ra sự cố (quá nhiệt mặt nóng `DS18B20`, đứt/lỗi cảm biến `SHT3x`).
* **`RPWM` và `LPWM`**:
  * **Thiết kế khuyến nghị trên PCB Carrier Board:** Đi sẵn **cả 2 chân `RPWM` và `LPWM`** vào 2 chân PWM riêng biệt của `ESP32-S3` (chỉ tốn thêm 1 đường mạch, sẵn sàng nâng cấp phần mềm không cần sửa PCB).
  * *(Nếu chắc chắn chỉ chạy 1 chiều làm lạnh và muốn tiết kiệm chân GPIO: nối cứng `LPWM` xuống `GND`, chỉ điều khiển `RPWM`.)*
* **`R_IS` và `L_IS`**: Chân báo dòng (có thể để trống nếu không dùng, hoặc đọc qua ADC nếu muốn giám sát quá dòng phần mềm).

---

## 3. Chế độ vận hành: 1 chiều vs. Đảo chiều (Làm lạnh ↔ Sưởi / Xả đá)

Vì `BTS7960` là **cầu H hoàn chỉnh (Full H-Bridge)**, phần cứng hỗ trợ đảo chiều dòng điện qua sò Peltier để chuyển giữa **Làm lạnh (Cooling)** và **Sưởi ấm / Xả đá mặt lạnh (Heating / Defrost)**.

### Bảng trạng thái xuất xung bắt buộc

| Chế độ | `R_EN` & `L_EN` | `RPWM` | `LPWM` | Ghi chú |
| :--- | :---: | :---: | :---: | :--- |
| **Làm lạnh (Cooling)** | `HIGH` | `0..255` (PWM) | `0` | Chế độ chính (99% thời gian vận hành ở ĐK phòng 28–32°C). |
| **Sưởi / Xả đá (Heating)** | `HIGH` | `0` | `0..90` (PWM giới hạn) | Chỉ dùng khi xả đá hoặc giữ ổn định nhiệt 2 chiều. |
| **Dừng bình thường** | `HIGH` | `0` | `0` | Sò ngừng chạy, nhiệt hồi tự nhiên. |
| **Ngắt khẩn cấp (Fail-Safe)** | `LOW` | `0` | `0` | Kích hoạt ngay khi quá nhiệt `DS18B20` hoặc lỗi `SHT3x`. |

> [!CAUTION]
> **Không bao giờ cấp đồng thời `RPWM > 0` và `LPWM > 0`.** Trong firmware cần viết hàm wrapper điều khiển `setPeltier(int16_t power)` đảm bảo luôn đặt chân còn lại về `0` trước khi xuất xung PWM.

---

## 4. 3 Quy tắc bảo vệ bắt buộc bằng Firmware nếu có đảo chiều

Sò Peltier rất nhạy cảm với sốc nhiệt và mất cân bằng tản nhiệt giữa 2 mặt. Nếu kích hoạt tính năng đảo chiều trong firmware, **bắt buộc** phải cài đặt đủ 3 lớp bảo vệ sau:

1. **Chống sốc nhiệt cơ học (Thermal Shock) bằng Dead-time + Soft-start:**
   * Đang chạy lạnh sâu (mặt nóng ~55°C, mặt lạnh ~5°C) mà đảo chiều đột ngột sẽ làm giãn nở nhiệt trái ngược gây nứt mối hàn bên trong sò.
   * **Giải pháp:** Bắt buộc chèn **thời gian chết (`Dead-time`) tối thiểu `30–60 giây`** (`RPWM = LPWM = 0`) trước khi đảo chiều, sau đó tăng dần duty PWM (**Soft-start / Slew-rate limit**).
2. **Giới hạn công suất trần chiều Sưởi để chống quá nhiệt mặt trong thùng:**
   * Mặt ngoài thùng có khối nhôm tản lớn + quạt 9×9cm mạnh; mặt trong buồng kín chỉ có tản nhôm nhỏ + quạt 4×4cm yếu. Nếu đảo sang sưởi 100% PWM, mặt trong sẽ bị tích nhiệt nhanh gây cháy sò hoặc biến dạng vỏ thùng.
   * **Giải pháp:** Giới hạn cứng **`LPWM <= 25%–35%`** (tương đương `duty <= 64..90` trên thang 8-bit) và liên tục giám sát nhiệt độ buồng qua `SHT3x`.
3. **Vùng chết (Deadband) cho PID để tránh đảo chiều liên tục quanh Setpoint:**
   * Không để bộ điều khiển PID vừa vọt lố dưới Setpoint `0.2°C` đã lập tức đảo sang sưởi.
   * **Giải pháp:** Đặt vùng chết (VD: trong khoảng `[Setpoint - 1.5°C, Setpoint]`), giữ `PWM = 0` để nhiệt tự hồi nhẹ từ môi trường; chỉ cho phép kích sưởi nhẹ khi nhiệt độ xuống thấp hơn `Setpoint - 1.5°C` và đã qua đủ thời gian `Dead-time`.
