# Mạch kích còi Buzzer dùng BJT (`S8050`) cho ESP32-S3

Tài liệu ghi chú kỹ thuật phần cứng cho khối còi báo (Buzzer) trên bo **Carrier Board** của dự án Thùng lạnh thông minh IoT.

---

## 1. Tại sao phải dùng BJT (`S8050`) thay vì nối thẳng vào GPIO ESP32-S3?

Mặc dù còi **`TMB12A03`** hoạt động ở đúng mức áp **`3V` (tương thích nguồn `3.3V`)**, **không được nối trực tiếp** 2 chân còi vào chân GPIO của `ESP32-S3` vì 2 lý do:

1. **Quá dòng chân GPIO:** `TMB12A03` là còi điện từ (có cuộn dây bên trong), dòng tiêu thụ khoảng **`25–30 mA`**, vượt mức dòng khuyến nghị an toàn của chân GPIO `ESP32-S3` (`12–20 mA`) → gây sụt áp (còi kêu yếu) và dễ làm suy/hỏng chân vi điều khiển.
2. **Xung cảm ứng ngược (Back-EMF):** Cuộn dây đóng ngắt ở tần số ~2.3 kHz sinh ra xung điện áp ngược dội thẳng về chân GPIO, dễ gây nhiễu hoặc chết cổng.

Dùng mạch khóa **BJT NPN (`S8050`)** giúp tách biệt hoàn toàn dòng tải còi khỏi chân GPIO (GPIO chỉ cần xuất dòng kích cực B khoảng `~2.6 mA`).

---

## 2. Linh kiện cho khối mạch còi

| STT | Linh kiện | Mã / Thông số | Số lượng | Ghi chú |
| :-: | :--- | :--- | :-: | :--- |
| 1 | Còi chủ động (Active Buzzer) | **`TMB12A03`** (`12×9.5mm`, `3V`) | 1 | Âm lượng vừa phải (~85 dB), phù hợp thiết bị y tế. |
| 2 | Transistor NPN | **`S8050` vỏ `TO-92`** (chân xỏ lỗ) | 1 | Chịu dòng `500 mA` (dư tải). Có thể thay bằng `2N4401` / `2N2222`. |
| 3 | Điện trở hạn dòng cực B | **`1kΩ`** (1/4W) | 1 | Giới hạn dòng từ GPIO vào cực B ở mức `~2.6 mA` (`(3.3V - 0.7V) / 1kΩ`). |
| 4 | Diode dập xung ngược | **`1N4148`** (hoặc `1N4007`) | 1 | Mắc song song ngược với 2 chân còi để triệt xung Back-EMF bảo vệ BJT. |

---

## 3. Sơ đồ đấu nối & Thứ tự chân `S8050 (TO-92)`

### Sơ đồ nguyên lý (Low-side NPN Switch)

```text
                +3.3V
                  │
          ┌───────┴───────┐
          │ (+)           │ (Vạch trắng / Cathode)
     [ TMB12A03 ]      [ 1N4148 ]
          │ (-)           │ (Anode)
          └───────┬───────┘
                  │
                  ├──── C (Chân 3 - Phải)
   GPIO ──[1kΩ]───┼──── B (Chân 2 - Giữa)   [ S8050 NPN ]
                  ├──── E (Chân 1 - Trái)
                  │
                 GND
```

### Cách nhận biết chân `S8050 (TO-92)` khi cắm mạch / vẽ Footprint
Đặt **mặt phẳng có in chữ hướng về phía bạn**, 3 chân hướng xuống dưới, từ **trái sang phải**:
* **Chân 1 (Trái): `E` (Emitter)** → nối **`GND`**.
* **Chân 2 (Giữa): `B` (Base)** → nối qua điện trở **`1kΩ`** tới chân **GPIO ESP32-S3**.
* **Chân 3 (Phải): `C` (Collector)** → nối cực **`(-)`** của còi `TMB12A03`.

*(Lưu ý kiểm tra lại datasheet theo hãng nếu đổi sang mã khác như `2N2222A` hoặc `D667` vì thứ tự chân có thể khác `E-B-C`.)*

---

## 4. Lưu ý lắp đặt & Điều khiển Firmware

* **Lắp đặt phần cứng:**
  * Sau khi hàn xong, **bóc tem giấy trắng *"REMOVE AFTER WASHING"*** trên mặt còi để tiếng kêu rõ đúng định mức.
  * Khi đặt PCB trong hộp nhựa ABS, khoét 1 lỗ nhỏ (`Ø5–8mm`) gần mặt còi để thoát âm.
* **Điều khiển Firmware (chuẩn hộp y tế — âm thanh gọn, không gây khó chịu):**
  * Kích mức **`HIGH`** trên chân GPIO → BJT dẫn bão hòa → còi kêu; mức **`LOW`** → tắt.
  * **Phản hồi nhấn nút:** `HIGH` trong `30–50 ms` (1 tiếng *"tít"* ngắn).
  * **Cảnh báo mở nắp / lệch ngưỡng:** bíp ngắt quãng `200 ms ON / 300 ms OFF`.
  * **Sự cố nghiêm trọng (quá nhiệt mặt nóng / mất cảm biến SHT3x):** bíp nhanh `3 tiếng liên tiếp` lặp lại.
