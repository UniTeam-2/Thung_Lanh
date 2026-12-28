# Test bộ tạo ẩm phun sương siêu âm 5V & mạch đóng cắt MOSFET Opto cách ly

## 1. Tên module
`test_tao_am_sieu_am` — Kiểm thử cụm tạo ẩm phun sương siêu âm `5V` và mạch đóng cắt cách ly `PC817 + IRLZ44N`.

## 2. Chức năng
* Kiểm tra đóng/ngắt bộ tạo sương siêu âm `5V` từ chân GPIO `ESP32-S3` qua Opto cách ly `PC817` và MOSFET kênh N `IRLZ44N`.
* Xác minh cơ chế khởi chạy thực tế của mạch tạo sương Type-C `5V` (tự động phun ngay khi cấp `5V` hay cần kích nút nguồn trên bo).
* Kiểm tra độ ổn định đường nguồn `5V` để đảm bảo đóng/ngắt tải phun sương không gây nhiễu hoặc reset `ESP32-S3`.

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Combo mạch tạo sương siêu âm DIY cổng Type-C `5V` + đĩa gốm `16mm/20mm (108kHz)` + giá đỡ & tăm bông + lọ chứa nước kín.
* Mạch đóng cắt MOSFET cách ly: Opto `PC817`, MOSFET `IRLZ44N`, điện trở `330Ω` (hạn dòng LED Opto), điện trở kéo xả `10kΩ` (cực Gate MOSFET).
* Nguồn `5V` từ ngõ ra `Mini560` (nhánh **không** qua UPS `IP5306`).
* Tụ gốm lọc nhiễu `100nF`.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Chế độ | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 18` | `PIN_HUMIDIFIER` | Output (Digital) | Xuất tín hiệu kích LED của Opto `PC817` qua điện trở `330Ω` để đóng/ngắt MOSFET `IRLZ44N`. |

## 5. Lưu ý đấu nối & kiểm thử
* **Phải dùng combo mạch dao động `108kHz` đi kèm đĩa gốm** — tuyệt đối không cấp nguồn DC `5V` trực tiếp vào đĩa gốm rời.
* **Luôn thấm ướt đều lõi tăm bông** trước khi cấp điện để tránh chạy khô gây cháy/nứt đĩa gốm.
* Không lấy nguồn cấp cho mạch tạo sương từ ngõ ra `OUT-5V` của UPS `IP5306` (tránh hao pin và sụt áp khi mất điện lưới).
* Bố trí lọ nước nắp vặn kín, khoét lỗ vừa khít lõi bông để không bị tràn nước ra buồng lạnh khi nghiêng thùng.
