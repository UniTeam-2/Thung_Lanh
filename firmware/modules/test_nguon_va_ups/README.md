# Test khối nguồn 12V, mạch hạ áp Mini560 5V & UPS dự phòng (IP5306)

## 1. Tên module
`test_nguon_va_ups` — Kiểm thử nguồn tổ ong 12V, mạch Buck cố định 5V (`Mini560`) và nguồn dự phòng UPS (`IP5306`).

## 2. Chức năng
* Kiểm tra ngõ ra nguồn tổ ong `12V - 15A` qua cầu chì bảo vệ `10A`.
* Kiểm tra cụm **đèn báo nguồn theo từng tầng** (giống đèn báo pha/nguồn tủ điện): đèn báo `12V` đặt **sau cầu chì `10A`** (kiêm báo đứt cầu chì) và đèn báo `5V` tại ngõ ra `Mini560`.
* Đo xác nhận ngõ ra cố định **`5.0V`** của module hạ áp `Mini560` trước khi cấp cho `ESP32-S3` và mạch tạo sương.
* Kiểm thử khả năng chuyển mạch nguồn dự phòng UPS `IP5306` khi rút/cắm nguồn `12V` đột ngột (kiểm tra có bị sụt áp gây Brownout Reset cho `ESP32-S3` hay không).
* Kiểm thử đọc tín hiệu báo mất nguồn chính `12V` (`POWER_LOSS`) để firmware kịp khóa PWM sò Peltier và phát cảnh báo.

## 3. Linh kiện sử dụng
* Nguồn tổ ong `12V - 15A` + dây nguồn AC `220V` + phích cắm `NANOCO 10A 250V`.
* Cầu chì ống `10A (5×20mm)` + đế cầu chì hàn PCB.
* Jack nguồn `XT60` / Domino `KF301 2P`.
* Module Buck `Mini560 5A Output 5V (Bản Pro)`.
* Tụ lọc nguồn: `1000µF/25V`, `470µF/16V`, tụ gốm `100nF`.
* Đèn báo nguồn: `LED SMD 1206 Đỏ` + điện trở `4.7kΩ` (hoặc `1kΩ`) cho rail `12V`; `LED SMD 1206 Xanh lá` + điện trở `1kΩ` (hoặc `330Ω`) cho rail `5V` *(tùy chọn thêm 1 LED Xanh lá + `330Ω`/`1kΩ` cho rail `3.3V`)*.
* Module UPS `IP5306 5V 2A` + cell pin `18650` (có mạch bảo vệ 1S, tùy chọn).
* Cầu phân áp (`10kΩ / 3.3kΩ` kèm diode bảo vệ) hoặc Opto `PC817` tạo tín hiệu báo mất nguồn `12V`.
* `ESP32-S3-DevKitC-1 N16R8`.
* Đồng hồ vạn năng VOM.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Chế độ | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 1` | `PIN_PWR_12V_SENSE` | Input (`ADC1_CH0` / Digital) | Đọc trạng thái còn/mất nguồn `12V` qua cầu phân áp `10kΩ/3.3kΩ` hoặc Opto `PC817` (dùng ADC1 để không xung đột Wi-Fi). |

## 5. Lưu ý đấu nối & kiểm thử
* **Đặt LED báo `12V` ở phía SAU cầu chì `10A`:** giúp nhận biết ngay tình trạng đứt cầu chì hoặc lỏng jack nguồn động lực; không gắn thêm LED vào nhánh ngõ ra UPS `IP5306` (bản thân module đã có 4 LED báo mức pin `25–100%`) và không dùng LED `1206` cho phía AC `220V`.
* **Bắt buộc đo VOM đúng `5.0V`** tại ngõ ra `OUT+/OUT-` của `Mini560` trước khi nối vào `ESP32-S3` hoặc chân `VIN` của `IP5306` (tránh mua/gắn nhầm bản 9V hoặc 12V).
* **Tuyệt đối không cấp thẳng nguồn `12V`** vào `VIN` của `IP5306` (sẽ làm cháy IC ngay lập tức).
* **Tách tải hợp lý:** nhánh qua UPS (`OUT-5V`) chỉ nuôi khối điều khiển (`ESP32-S3 + TFT + cảm biến + còi + công tắc từ`); mạch tạo sương `5V` lấy trực tiếp từ `Mini560 5V` (không qua UPS).
* `IP5306` không có bảo vệ ngược cực pin `18650` — kiểm tra kỹ cực `BAT / GND` trước khi lắp pin.
* Thử rút/cắm nguồn `12V` 5–10 lần khi `ESP32-S3` đang chạy Wi-Fi + `TFT` để đánh giá hiện tượng Brownout Reset; có thể lắp thêm tụ hóa `1000µF–2200µF/10V` sát ngõ ra `OUT-5V`.
