# Test màn hình màu `TFT 2.4" SPI (ILI9341)` & hiển thị mã QR

## 1. Tên module
`test_man_hinh_tft_qr` — Kiểm thử màn hình màu `TFT 2.4" SPI (ILI9341, 240×320)` và hiển thị mã QR.

## 2. Chức năng
* Kiểm tra giao tiếp SPI tốc độ cao (bus `FSPI` phần cứng) giữa `ESP32-S3` và driver `ILI9341`.
* Hiển thị giao diện thông số trực quan: nhiệt độ, độ ẩm, ngưỡng đặt, chế độ điều khiển, trạng thái an toàn/nguồn/mạng.
* Dựng mã QR có kích thước và độ tương phản đủ rõ để camera điện thoại quét trực tiếp phục vụ check-in GPS / truy xuất hành trình.
* Kiểm thử bật/tắt hoặc điều chỉnh độ sáng đèn nền (`TFT_BL`).

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Màn hình cảm ứng `TFT LCD 2.4" SPI ILI9341` (`240×320`).
* Breadboard & dây cắm Dupont.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Giao thức / Chiều | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 12` | `TFT_SCK` | SPI SCK (`FSPI`) | Xung nhịp SPI (dùng chung được với Touch `XPT2046`). |
| `GPIO 11` | `TFT_MOSI` | SPI MOSI (`FSPI`) | Dữ liệu ra màn hình (dùng chung được với Touch `XPT2046`). |
| `GPIO 13` | `TFT_MISO` | SPI MISO (`FSPI`) | Dữ liệu về MCU (dùng chung được với Touch `XPT2046`). |
| `GPIO 10` | `TFT_CS` | Output (`SPI CS`) | Chip Select màn hình `ILI9341`. |
| `GPIO 14` | `TFT_DC` | Output (Digital) | Data/Command màn hình `ILI9341`. |
| `GPIO 21` | `TFT_RST` | Output (Digital) | Reset phần cứng màn hình `ILI9341`. |
| `GPIO 47` | `TFT_BL` | Output (Digital / PWM) | Điều khiển đèn nền Backlight (`LED` trên màn hình). |

* Nguồn cấp: kiểm tra jumper `J1` / ổn áp `3.3V` trên module TFT (ưu tiên cấp `3.3V` logic đồng mức với `ESP32-S3`; nếu cấp `VCC = 5V` thì đảm bảo chân tín hiệu logic tương thích `3.3V`).

## 5. Lưu ý đấu nối & kiểm thử
* Có thể dùng chung 3 đường `SCK / MOSI / MISO` (`GPIO 12 / 11 / 13`) với bộ cảm ứng `XPT2046` nếu mở rộng sau này (`T_CS` dự phòng `GPIO 2`).
* Khi biên dịch dùng bộ đệm khung hình / `LVGL`, cần bật đúng **`Flash Size: 16MB`** và **`PSRAM: OPI PSRAM`**.
* Kiểm tra quét mã QR thực tế bằng điện thoại ở khoảng cách `15–30cm` trong cả môi trường sáng và thiếu sáng.
