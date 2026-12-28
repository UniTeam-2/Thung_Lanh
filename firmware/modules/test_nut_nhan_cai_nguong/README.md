# Test cụm 4 nút nhấn cài đặt ngưỡng tại chỗ

## 1. Tên module
`test_nut_nhan_cai_nguong` — Kiểm thử mạch 4 nút nhấn `6×6mm V3` phục vụ cài ngưỡng 2 chiều tại chỗ.

## 2. Chức năng
* Kiểm tra đọc chính xác 4 nút nhấn: `MODE`, `UP (+)`, `DOWN (-)`, `OK / SET`.
* Kiểm thử chống dội phím (debounce) và phân biệt thao tác nhấn ngắn / nhấn giữ (tăng/giảm nhanh).
* Đảm bảo khả năng chỉnh ngưỡng nhiệt độ, độ ẩm và chọn chế độ điều khiển (`Hysteresis` / `PID`) ngay trên thùng lạnh để chứng minh đồng bộ 2 chiều với Web Dashboard.

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Mạch `4 nút nhấn 6×6mm V3`.
* Breadboard & dây cắm Dupont.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Chế độ | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 39` | `BTN_MODE` | Input (`INPUT_PULLUP`) | Nút `MODE` (chuyển mục cài đặt / chế độ). |
| `GPIO 40` | `BTN_UP` | Input (`INPUT_PULLUP`) | Nút `UP (+)` (tăng giá trị ngưỡng). |
| `GPIO 41` | `BTN_DOWN` | Input (`INPUT_PULLUP`) | Nút `DOWN (-)` (giảm giá trị ngưỡng). |
| `GPIO 42` | `BTN_OK` | Input (`INPUT_PULLUP`) | Nút `OK / SET` (xác nhận lưu ngưỡng). |

* Chân chung `GND` của mạch 4 nút nối về `GND` của `ESP32-S3`.

## 5. Lưu ý đấu nối & kiểm thử
* Kiểm tra lại cực tính thực tế của mạch 4 nút `6×6mm V3` (đa số thiết kế tích cực mức `LOW`, chân chung nối `GND`).
* Không nhấn giữ nút trong lúc cấp nguồn / reset board.
* Test từng nút riêng lẻ và thao tác nhấn liên tục/nhấn giữ để kiểm tra không bị nhảy số kép.
