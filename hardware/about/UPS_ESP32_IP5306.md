# Ghi chú thiết kế & kiểm thử UPS cho ESP32-S3 (Module IP5306 5V 2A)

## 1. Thông tin module thử nghiệm
- **Loại mạch:** Module sạc + tăng áp 5V 2A dùng IC **IP5306** (hỗ trợ vừa sạc vừa xả — *Charge & Discharge*, có 4 LED báo mức pin `25% / 50% / 75% / 100%` và nút `KEY`).
- **Mục đích:** Làm nguồn dự phòng (UPS) nuôi khối điều khiển khi mất nguồn tổ ong `12V`, giúp thiết bị ghi nhận sự kiện mất điện, bảo toàn log `LittleFS` / `Hash Chain` và phát cảnh báo.

---

## 2. Nguyên tắc đấu dây an toàn
- **`VIN` chỉ cấp `5V`:** Lấy từ ngõ ra **`Mini560 5V`**. **Tuyệt đối không đấu thẳng nguồn tổ ong `12V`** (sẽ cháy IC IP5306 ngay lập tức).
- **Tách tải hợp lý:**
  - **Nhánh qua UPS (`OUT-5V`):** Chỉ nuôi `ESP32-S3 + TFT SPI + SHT3x + DS18B20 + Công tắc từ MC-38 + Còi Buzzer` (tổng tải `~0.4A – 0.6A`, rất nhẹ cho mạch 2A).
  - **Nhánh không qua UPS (lấy trực tiếp từ `Mini560 5V`):** Mạch phun sương siêu âm `5V` (khi mất nguồn `12V`, sò Peltier ngừng chạy nên không cần cấp pin cho bộ tạo ẩm, tránh sụt áp và hao pin).
- **Bảo vệ pin `18650`:** Mạch `IP5306` **không có chống ngược cực pin** ở chân `BAT / GND`. Phải kiểm tra đúng cực tính trước khi lắp và ưu tiên dùng cell `18650` có mạch bảo vệ 1S sẵn.
- **Tín hiệu báo mất nguồn chính `12V`:** Lấy 1 nhánh từ nguồn `12V` qua cầu phân áp (ví dụ `10kΩ / 3.3kΩ` kèm diode bảo vệ) hoặc Opto đưa về 1 chân GPIO của ESP32-S3 để nhận biết ngay khi mất điện lưới.

---

## 3. Các hạn chế ("bẫy" kỹ thuật) của IP5306 cần lưu ý
1. **Sụt áp chuyển mạch (Switch-over glitch):** `IP5306` là IC sạc dự phòng hỗ trợ pass-through, **không phải UPS 0ms chuyên dụng**. Khi rút hoặc cắm nguồn `VIN` đột ngột, ngõ ra `OUT-5V` có thể bị nháy/sụt áp vài chục ms → dễ gây **Brownout Reset** cho ESP32-S3.
2. **Tự ngắt khi tải nhẹ:** Bản `IP5306` tiêu chuẩn tự tắt `OUT-5V` sau ~32 giây nếu dòng tiêu thụ `< 45–50mA`.
   - Khi `ESP32-S3` bật Wi-Fi + màn hình TFT màu `2.4"` (ăn đều `150–350mA`), mạch **không bị tự tắt**.
   - **Lưu ý:** Không đưa ESP32-S3 vào chế độ `Deep Sleep` khi chạy qua mạch này.

---

## 4. Quy trình test thực tế (5 phút khi nhận hàng)
1. **Lắp đúng tải thật:** Nguồn `12V` → `Mini560 5V` → `VIN` của IP5306; gắn pin `18650` đã sạc vào `BAT`; đấu `ESP32-S3` (đang kết nối Wi-Fi) + màn hình `TFT` vào `OUT-5V`.
2. **Test rút / cắm nguồn `12V` đột ngột (5–10 lần):**
   - Quan sát màn hình TFT và mở **Serial Monitor** kiểm tra xem có bị reset (`rst:0x...` Brownout / Power-on reset) hay không.
   - Lắp thêm **1 tụ hóa `1000µF – 2200µF / 10V`** ngay sát cặp chân `OUT-5V` và `GND` rồi test lại để xem tụ có gánh qua được cú sụt áp chuyển mạch không.

---

## 5. Phương án chốt sau khi test
- **Trường hợp A — Không bị reset:** Dùng trực tiếp mạch `IP5306` (+ tụ lọc `OUT-5V`) làm UPS cho hệ thống.
- **Trường hợp B — Có reset nhẹ 1 lần (1–2 giây) khi rút dây:** Chấp nhận reset nhẹ để tối ưu chi phí PoC và **xử lý triệt để bằng Firmware**:
  1. **Lưu cấu hình vào NVS (`Preferences`):** Lưu `setpoint_temp`, `setpoint_hum`, chế độ `HYSTERESIS / PID` ngay mỗi khi thay đổi để không mất sau reboot.
  2. **Nối tiếp `Hash Chain` từ `LittleFS`:** Khi khởi động lại, đọc bản ghi hợp lệ cuối cùng trong `LittleFS` để lấy lại `last_hash` và `seq` (không khởi tạo lại chuỗi mới).
  3. **Ghi log an toàn chống cụt file:** Mở file → ghi trọn 1 dòng JSON → `flush()` → `close()` ngay; khi boot kiểm tra dòng cuối cùng, nếu bị cắt nửa chừng do sập nguồn thì bỏ qua dòng lỗi đó.
  4. **Báo sự kiện mất điện (`POWER_LOSS`):** Vừa boot xong, đọc chân GPIO báo nguồn `12V` — nếu thấy mất `12V` thì khóa PWM sò Peltier = `0`, hiển thị biểu tượng pin/cảnh báo lên TFT, kêu còi ngắn và đẩy cảnh báo lên Web Dashboard.
  5. **Tránh Boot Loop khi pin yếu:** Khi chạy ở chế độ pin (mất `12V`), giảm tần suất gửi MQTT (ví dụ `10–15s/lần` thay vì `2s/lần`) để tránh dòng đỉnh Wi-Fi gây sụt áp lặp reset khi pin gần cạn.

> **Lưu ý chung:** Dù kết quả test thuộc Trường hợp A hay B, các cơ chế ở mục (1), (2), (3) vẫn nên cài đặt sẵn trong firmware để bảo vệ toàn vẹn dữ liệu khi cạn sạch pin hoặc khi Watchdog tự khởi động lại.

---

## 6. Hướng nâng cấp (nếu cần UPS 0ms tuyệt đối trên PCB chính)
- Thay bằng **mạch UPS 5V 2A chuyên dụng không gián đoạn** (tách riêng IC sạc và IC Boost có mạch Power Path), hoặc tích hợp trực tiếp mạch **Power Path (`1 Diode Schottky SS34 + 1 P-MOSFET`)** trên PCB Carrier Board để chuyển mạch `0ms` không chớp màn hình.
