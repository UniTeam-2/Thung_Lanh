# Danh sách Module Kiểm thử Phần cứng & Firmware — Thùng lạnh thông minh IoT

Thư mục này chia toàn bộ linh kiện và nguyên lý của đề tài thành **12 module nhỏ độc lập** để kiểm thử từng chức năng trước khi ghép thành sản phẩm hoàn chỉnh và chốt vẽ PCB Carrier Board.

Các module được phân thành 5 nhóm:
1. **Nguồn & An toàn:** `test_nguon_va_ups`
2. **Cảm biến:** `test_sht30_nhiet_am`, `test_ds18b20_mat_nong`, `test_cong_tac_tu_mo_nap`
3. **Hiển thị & Giao tiếp người dùng:** `test_man_hinh_tft_qr`, `test_nut_nhan_cai_nguong`, `test_coi_buzzer_led`
4. **Công suất & Chấp hành:** `test_peltier_bts7960`, `test_tao_am_sieu_am`
5. **Điều khiển vòng kín & IoT / Lưu trữ:** `test_dieu_khien_nhiet_am`, `test_wifi_mqtt_iot`, `test_littlefs_hash_chain`

---

## 1. Tổng hợp 12 module kiểm thử

| STT | Nhóm | Thư mục module | Chức năng chính | Linh kiện cốt lõi | Chân GPIO (`ESP32-S3 N16R8`) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | Nguồn & An toàn | [`test_nguon_va_ups`](./test_nguon_va_ups/README.md) | Kiểm tra nguồn 12V, đèn báo nguồn 12V/5V, hạ áp cố định 5.0V, chuyển mạch UPS và báo mất nguồn 12V | Nguồn tổ ong 12V-15A, cầu chì 10A, Mini560 5V, LED 1206 Đỏ/Xanh, IP5306 + pin 18650 | `GPIO 1` |
| 2 | Cảm biến | [`test_sht30_nhiet_am`](./test_sht30_nhiet_am/README.md) | Đọc nhiệt độ & độ ẩm buồng lạnh, phát hiện lỗi mất cảm biến, đối chiếu sai số | `SHT30 (SHT30D)` I2C, nhiệt ẩm kế chuẩn | `GPIO 8, 9` (I2C dùng chung) |
| 3 | Cảm biến | [`test_ds18b20_mat_nong`](./test_ds18b20_mat_nong/README.md) | Đo nhiệt độ mặt nóng sò Peltier, phát hiện đứt dây và quá nhiệt bảo vệ | `DS18B20` đầu dò chống nước, trở kéo lên `4.7kΩ`, keo `HY510` | `GPIO 4` |
| 4 | Cảm biến | [`test_cong_tac_tu_mo_nap`](./test_cong_tac_tu_mo_nap/README.md) | Phát hiện đóng/mở nắp thùng, chống dội và ghi nhận sự kiện chống can thiệp | Công tắc từ `MC-38` (thường đóng `NC`) | `GPIO 5` |
| 5 | Hiển thị & UI | [`test_man_hinh_tft_qr`](./test_man_hinh_tft_qr/README.md) | Hiển thị thông số vận hành và mã QR rõ nét để quét bằng điện thoại | Màn hình `TFT 2.4" SPI ILI9341` (`240×320`) | `GPIO 10, 11, 12, 13, 14, 21, 47` |
| 6 | Hiển thị & UI | [`test_nut_nhan_cai_nguong`](./test_nut_nhan_cai_nguong/README.md) | Chỉnh ngưỡng nhiệt độ, độ ẩm và chế độ điều khiển tại chỗ | Mạch 4 nút nhấn `6×6mm V3` (`MODE`, `UP`, `DOWN`, `OK`) | `GPIO 39, 40, 41, 42` |
| 7 | Hiển thị & UI | [`test_coi_buzzer_led`](./test_coi_buzzer_led/README.md) | Phát âm báo trạng thái/cảnh báo/sự cố và LED chỉ thị | Còi `TMB12A03` (`3V`), BJT `S8050`, trở `1kΩ`, diode `1N4148`, LED `1206` | `GPIO 6, 7` |
| 8 | Công suất | [`test_peltier_bts7960`](./test_peltier_bts7960/README.md) | Điều khiển PWM sò Peltier, ngắt khẩn cấp, test tản nhiệt và quạt khi tải `5–6A` | `BTS7960 43A`, `TEC1-12706`, bộ tản nhiệt 2 mặt + 2 quạt `12V`, keo `HY510` | `GPIO 15, 16, 17` *(dự phòng `GPIO 2`)* |
| 9 | Công suất | [`test_tao_am_sieu_am`](./test_tao_am_sieu_am/README.md) | Đóng/ngắt bộ tạo ẩm siêu âm `5V` cách ly, kiểm tra nhiễu nguồn | Mạch tạo sương `5V` Type-C + đĩa gốm `108kHz`, `PC817` + `IRLZ44N` | `GPIO 18` |
| 10 | Điều khiển | [`test_dieu_khien_nhiet_am`](./test_dieu_khien_nhiet_am/README.md) | Ghép cảm biến & chấp hành để test vòng kín `Hysteresis` / `PID-PWM` và Fail-Safe | Tổ hợp `SHT30`, `DS18B20`, `Peltier BTS7960`, `Tạo ẩm 5V`, thùng PU `6–8L` | `GPIO 4, 8, 9, 15, 16, 17, 18` *(dùng chung)* |
| 11 | IoT | [`test_wifi_mqtt_iot`](./test_wifi_mqtt_iot/README.md) | Kết nối Wi-Fi, đồng bộ giờ `NTP`, truyền telemetry & nhận lệnh 2 chiều MQTT | `ESP32-S3-DevKitC-1 N16R8` (Wi-Fi 2.4GHz tích hợp) | Không chiếm GPIO ngoại vi |
| 12 | Lưu trữ | [`test_littlefs_hash_chain`](./test_littlefs_hash_chain/README.md) | Lưu cấu hình `NVS`, log offline `LittleFS` và chuỗi băm `SHA-256` chống sửa đổi | `ESP32-S3-DevKitC-1 N16R8` (`16MB Flash`, `8MB OPI PSRAM`) | Không chiếm GPIO ngoại vi |

---

## 2. Bảng phân công chân GPIO thống nhất (`ESP32-S3-DevKitC-1 N16R8`)

### Các chân tuyệt đối KHÔNG dùng / giữ nguyên chức năng hệ thống
* **`GPIO 35, 36, 37`**: Bị chiếm nội bộ bởi **OPI PSRAM (8MB)** trên bản `N16R8`.
* **`GPIO 0, 3, 45, 46`**: Chân **Strapping** (Boot / JTAG / `VDD_SPI`).
* **`GPIO 19, 20`**: **Native USB OTG** (`D-`, `D+`).
* **`GPIO 43, 44`**: **UART0 TX/RX** (Serial debug / nạp chương trình).
* **`GPIO 38, 48`**: LED RGB `WS2812` onboard (tùy phiên bản DevKitC-1 v1.0 / v1.1).

### Các chân GPIO phân công cho 12 module (không trùng lặp)

| GPIO | Tên tín hiệu | Giao thức / Chiều | Module sử dụng | Dùng chung / Ghi chú |
| :---: | :--- | :--- | :--- | :--- |
| `GPIO 1` | `PIN_PWR_12V_SENSE` | Input (`ADC1_CH0` / Digital) | `test_nguon_va_ups` | Báo mất nguồn 12V qua cầu phân áp `10kΩ/3.3kΩ` hoặc Opto `PC817` (dùng ADC1 để không xung đột Wi-Fi). |
| `GPIO 2` | `PIN_FAN_CTRL` *(dự phòng)* | Output (Digital / PWM) | `test_peltier_bts7960` | Dự phòng điều khiển quạt 12V mặt lạnh qua `PC817 + IRLZ44N` (hoặc `T_CS` nếu dùng cảm ứng TFT). |
| `GPIO 4` | `PIN_DS18B20_DATA` | 1-Wire (Bidirectional) | `test_ds18b20_mat_nong`, `test_dieu_khien_nhiet_am` | Kéo lên `3.3V` qua điện trở `4.7kΩ`. |
| `GPIO 5` | `PIN_DOOR_SENSOR` | Input (`INPUT_PULLUP`) | `test_cong_tac_tu_mo_nap` | Công tắc từ `MC-38 (NC)` nối xuống `GND` (đóng nắp = `LOW`, mở nắp = `HIGH`). |
| `GPIO 6` | `PIN_BUZZER` | Output (Digital) | `test_coi_buzzer_led` | Kích cực B của BJT `S8050` qua điện trở `1kΩ` (tích cực `HIGH`). |
| `GPIO 7` | `PIN_LED_STATUS` | Output (Digital) | `test_coi_buzzer_led` | LED báo trạng thái/cảnh báo `1206` qua điện trở `330Ω`. |
| `GPIO 8` | `I2C_SDA` | I2C Data | `test_sht30_nhiet_am`, `test_dieu_khien_nhiet_am` | Bus I2C chuẩn ESP32-S3 (`SHT30` địa chỉ `0x44`, dùng chung được với thiết bị I2C khác). |
| `GPIO 9` | `I2C_SCL` | I2C Clock | `test_sht30_nhiet_am`, `test_dieu_khien_nhiet_am` | Bus I2C chuẩn ESP32-S3 (dùng chung bus với `GPIO 8`). |
| `GPIO 10` | `TFT_CS` | SPI CS (`FSPI`) | `test_man_hinh_tft_qr` | Chip Select màn hình `TFT ILI9341`. |
| `GPIO 11` | `TFT_MOSI` | SPI MOSI (`FSPI`) | `test_man_hinh_tft_qr` | Dùng chung bus SPI nếu nối thêm Touch `XPT2046`. |
| `GPIO 12` | `TFT_SCK` | SPI SCK (`FSPI`) | `test_man_hinh_tft_qr` | Dùng chung bus SPI nếu nối thêm Touch `XPT2046`. |
| `GPIO 13` | `TFT_MISO` | SPI MISO (`FSPI`) | `test_man_hinh_tft_qr` | Dùng chung bus SPI nếu nối thêm Touch `XPT2046`. |
| `GPIO 14` | `TFT_DC` | Output (Digital) | `test_man_hinh_tft_qr` | Data/Command màn hình `TFT ILI9341`. |
| `GPIO 15` | `PELTIER_EN` | Output (Digital) | `test_peltier_bts7960`, `test_dieu_khien_nhiet_am` | Nối chung `R_EN` & `L_EN` của `BTS7960` để ngắt khẩn cấp (`LOW`). |
| `GPIO 16` | `PELTIER_RPWM` | Output (`LEDC PWM`) | `test_peltier_bts7960`, `test_dieu_khien_nhiet_am` | PWM chiều Làm lạnh (`Cooling`). |
| `GPIO 17` | `PELTIER_LPWM` | Output (`LEDC PWM`) | `test_peltier_bts7960`, `test_dieu_khien_nhiet_am` | PWM chiều Sưởi/Xả đá (`Heating`, luôn `0` khi làm lạnh). |
| `GPIO 18` | `PIN_HUMIDIFIER` | Output (Digital) | `test_tao_am_sieu_am`, `test_dieu_khien_nhiet_am` | Kích Opto `PC817` → MOSFET `IRLZ44N` đóng ngắt bộ tạo sương `5V`. |
| `GPIO 21` | `TFT_RST` | Output (Digital) | `test_man_hinh_tft_qr` | Reset màn hình `TFT ILI9341`. |
| `GPIO 39` | `BTN_MODE` | Input (`INPUT_PULLUP`) | `test_nut_nhan_cai_nguong` | Nút `MODE` trên mạch 4 nút nhấn `6×6mm V3`. |
| `GPIO 40` | `BTN_UP` | Input (`INPUT_PULLUP`) | `test_nut_nhan_cai_nguong` | Nút `UP (+)` trên mạch 4 nút nhấn `6×6mm V3`. |
| `GPIO 41` | `BTN_DOWN` | Input (`INPUT_PULLUP`) | `test_nut_nhan_cai_nguong` | Nút `DOWN (-)` trên mạch 4 nút nhấn `6×6mm V3`. |
| `GPIO 42` | `BTN_OK` | Input (`INPUT_PULLUP`) | `test_nut_nhan_cai_nguong` | Nút `OK / SET` trên mạch 4 nút nhấn `6×6mm V3`. |
| `GPIO 47` | `TFT_BL` | Output (Digital / PWM) | `test_man_hinh_tft_qr` | Đèn nền Backlight màn hình `TFT ILI9341`. |

---

## 3. Thứ tự kiểm thử khuyến nghị

1. **Nguồn & An toàn:** `test_nguon_va_ups` (đo xác nhận `12V` và đúng `5.0V` trước khi cắm ESP32-S3).
2. **Cảm biến đơn lẻ:** `test_sht30_nhiet_am` → `test_ds18b20_mat_nong` → `test_cong_tac_tu_mo_nap`.
3. **Hiển thị & Giao tiếp người dùng:** `test_coi_buzzer_led` → `test_nut_nhan_cai_nguong` → `test_man_hinh_tft_qr`.
4. **Tải công suất:** `test_tao_am_sieu_am` → `test_peltier_bts7960`.
5. **Điều khiển vòng kín:** `test_dieu_khien_nhiet_am` (chốt tham số `Hysteresis` / `PID` và bảo vệ `Fail-Safe`).
6. **IoT & Toàn vẹn dữ liệu:** `test_wifi_mqtt_iot` và `test_littlefs_hash_chain` *(có thể phát triển song song trên bo `ESP32-S3` dự phòng)*.
