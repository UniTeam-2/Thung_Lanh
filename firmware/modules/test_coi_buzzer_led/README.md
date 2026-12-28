# Test còi báo động (`TMB12A03` + `S8050`) & LED báo trạng thái

## 1. Tên module
`test_coi_buzzer_led` — Kiểm thử mạch kích còi chủ động `TMB12A03` qua BJT NPN `S8050` và LED chỉ thị trạng thái.

## 2. Chức năng
* Kiểm tra mạch khóa Low-side NPN (`S8050`) kích còi chủ động `TMB12A03 (3V)` an toàn, tách dòng tải còi (`25–30mA`) khỏi chân GPIO của `ESP32-S3`.
* Kiểm thử các mẫu âm báo chuẩn thiết bị y tế:
  * **Phản hồi nhấn nút:** `HIGH` `30–50ms` (1 tiếng *"tít"* ngắn).
  * **Cảnh báo mở nắp / lệch ngưỡng:** bíp ngắt quãng `200ms ON / 300ms OFF`.
  * **Sự cố nghiêm trọng (quá nhiệt / mất cảm biến):** bíp nhanh `3 tiếng liên tiếp` lặp lại.
* Kiểm tra LED chỉ thị trạng thái hoạt động (Xanh lá) / cảnh báo lỗi (Đỏ).

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Còi chủ động (Active Buzzer) `TMB12A03` (`3V`, `12×9.5mm`).
* Transistor NPN `S8050` vỏ `TO-92`.
* Điện trở `1kΩ` (hạn dòng cực B của `S8050`).
* Diode dập xung ngược `1N4148` (hoặc `1N5819`).
* LED SMD `1206` Xanh lá & Đỏ + điện trở hạn dòng `220Ω` hoặc `330Ω`.
* Breadboard & dây cắm Dupont.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Chế độ | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 6` | `PIN_BUZZER` | Output (Digital) | Kích cực B của `S8050` qua điện trở `1kΩ` (mức `HIGH` = còi kêu, `LOW` = tắt). |
| `GPIO 7` | `PIN_LED_STATUS` | Output (Digital) | Kích LED báo trạng thái/cảnh báo `1206` qua điện trở `330Ω`. |

* Nguồn cấp cho cực `(+)` còi `TMB12A03`: **`3.3V`**; cực `(-)` nối vào chân **`C`** của `S8050`; chân **`E`** nối **`GND`**.

## 5. Lưu ý đấu nối & kiểm thử
* **Tuyệt đối không nối trực tiếp** còi `TMB12A03` vào chân GPIO `ESP32-S3` (quá dòng khuyến nghị và gây xung cảm ứng ngược Back-EMF).
* Kiểm tra đúng thứ tự chân `S8050 (TO-92)`: đặt mặt phẳng có chữ hướng về bạn, chân hướng xuống, từ **trái sang phải** là **`E - B - C`**.
* Bắt buộc mắc ngược diode `1N4148` song song 2 chân còi (Cathode về `+3.3V`, Anode về chân `C`) để triệt xung ngược bảo vệ BJT.
* Bóc tem giấy trắng trên mặt còi sau khi hàn để đạt âm lượng đúng định mức; khi lắp trong hộp ABS nên khoét lỗ thoát âm `Ø5–8mm`.
