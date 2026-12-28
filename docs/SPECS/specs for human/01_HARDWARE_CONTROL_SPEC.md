# ĐẶC TẢ PHẦN CỨNG, CƠ KHÍ & LUẬT ĐIỀU KHIỂN — THÙNG LẠNH THÔNG MINH IoT

- **Mã tài liệu:** `HUMAN-SPEC-01`
- **Tham chiếu Đặc tả Mẹ:** [00_SYSTEM_SPEC.md](../00_SYSTEM_SPEC.md) (`v1.0.0`)
- **Đối tượng áp dụng & Tính KPI:**
  - **Vai trò 1:** Cơ khí & Nhiệt – Động lực
  - **Vai trò 2:** Điện tử, Mạch công suất & PCB Carrier Board
  - **Vai trò 3:** Lập trình Nhúng (`ESP32-S3-DevKitC-1 N16R8`)

---

## 1. Thiết kế Cơ khí & Bố trí Nhiệt – Khí động học (Vai trò 1)

### 1.1. Thông số buồng lạnh & Vật liệu cách nhiệt
- **Dung tích lọt lòng mục tiêu:** `6 – 8 Lít` (tối đa không quá `12 Lít` để đảm bảo sò đơn `TEC1-12706` ~60W kéo giảm được `12–18°C` so với nhiệt độ môi trường phòng `28–30°C` trong thời gian `< 25 phút`).
- **Kết cấu vách:** Thùng cách nhiệt đúc foam **PU (Polyurethane)** hoặc hộp nhựa 2 lớp lót xốp XPS/PU dày `>= 25 mm`, nắp đậy có **gioăng cao su / mút EVA kín khí** xung quanh viền.
- **Tách khoang bắt buộc:**
  - **Khoang Lạnh – Ẩm (Bên trong thùng):** Chỉ chứa khối nhôm lạnh + quạt tuần hoàn nhỏ `40×40mm (12V)`, đầu đo `SHT30` (bọc vỏ bảo vệ chống đọng nước trực tiếp), đầu phun sương siêu âm `5V` và khay/mút thấm nước ngưng.
  - **Khoang Khô – Điện tử (Hộp gá mặt ngoài/bên hông thùng):** Chứa bo `PCB Carrier Board`, `ESP32-S3`, `BTS7960`, `Mini560`, `IP5306 + Pin 18650`, màn hình `TFT 2.4"` và cụm `4 nút nhấn` hướng ra mặt trước để thao tác và quét QR.

### 1.2. Cụm truyền nhiệt Sò Peltier `TEC1-12706` & Chống cầu nhiệt
```mermaid
flowchart TB
    HOT_FAN["Quạt hút/thổi mặt nóng 90x90mm (12V - Luôn chạy khi có nguồn 12V)"] --> HOT_SINK["Khối nhôm tản nhiệt lớn mặt nóng + Đầu dò DS18B20 (keo HY510)"]
    HOT_SINK --> TEC["Sò TEC1-12706 (Đệm cách nhiệt PU/EVA quanh viền chống cầu nhiệt)"]
    TEC --> COLD_EXT["Khối nhôm đệm nối dài xuyên vách thùng (Spacer Block)"]
    COLD_EXT --> COLD_SINK["Tản nhiệt nhôm mặt lạnh + Quạt tuần hoàn 40x40mm + Khay hứng nước ngưng"]
```

- **Quy tắc chống cầu nhiệt (Thermal Bridge Prevention):** Độ dày vách thùng (`~25–30 mm`) lớn hơn độ dày viên sò Peltier (`~3.8 mm`), do đó bắt buộc dùng **khối nhôm truyền nhiệt trung gian (Cold Block)** xuyên qua lỗ khoét vừa khít, chèn **xốp EVA + keo Silicon trung tính** quanh khe hở. Tuyệt đối không dùng ốc sắt xuyên thẳng từ lá nhôm nóng sang lá nhôm lạnh mà không có vòng đệm nhựa/nylon cách nhiệt.
- **Vị trí đặt cảm biến:**
  - **`SHT30`:** Gắn trên vách đối diện hoặc vùng khí hồi của quạt tuần hoàn, **cách miệng phun sương tối thiểu `10–12 cm`** và không nằm thẳng luồng sương phun trực tiếp (tránh bão hòa `100% RH` giả tạo).
  - **`DS18B20`:** Kẹp sát gốc đế nhôm mặt nóng sò Peltier kèm keo tản nhiệt `HY510` để phản ứng tức thời nếu quạt mặt nóng bị kẹt hoặc hỏng.
  - **Công tắc từ `MC-38 (NC)`:** Phần có dây gắn cố định trên mép thân thùng, thanh nam châm gắn trên mép nắp sao cho khe hở khi đóng nắp `<= 8 mm`.

---

## 2. Kiến trúc Nguồn, Mạch Công suất & PCB Carrier Board (Vai trò 2)

### 2.1. Sơ đồ phân phối nguồn & Tách tải UPS `IP5306`

```mermaid
flowchart LR
    PSU["Nguồn tổ ong 12V - 15A"] --> FUSE["Cầu chì tổng 10A + Domino công suất"]
    FUSE -->|"Nhánh 12V Công suất (16-18 AWG)"| BTS["BTS7960 43A -> TEC1-12706 (~5-6A)"]
    FUSE -->|"Nhánh 12V Quạt"| FANS["Quạt nóng 90mm + Quạt lạnh 40mm"]
    FUSE -->|"Giám sát mất điện"| SENSE["Cầu phân áp 10k/3.3k (hoặc PC817) -> GPIO 1"]
    FUSE -->|"Hạ áp DC-DC"| BUCK["Mini560 5.0V (4A)"]

    BUCK -->|"KHÔNG qua UPS"| HUM_PWR["PC817 + IRLZ44N -> Mạch tạo ẩm siêu âm 5V"]
    BUCK -->|"Cấp VIN 5.0V"| UPS["Module UPS IP5306 + Pin 18650 (Có mạch bảo vệ 1S)"]

    UPS -->|"OUT-5V + Tụ bù 1000-2200uF/10V"| CTRL["5V ESP32-S3 + TFT 2.4 + Cảm biến + Còi S8050"]
```

- **Các nguyên tắc an toàn điện bắt buộc:**
  1. **`VIN` của `IP5306` chỉ nhận `5.0V` từ `Mini560`** (cấm đấu `12V` vào `IP5306`).
  2. **Tách bộ tạo ẩm `5V` ra khỏi `OUT-5V` của `IP5306`:** Khi mất nguồn `12V`, sò Peltier đã dừng nên bộ tạo ẩm phải tắt theo để không kéo sụt áp pin UPS.
  3. **Tụ bù chống Brownout Reset:** Hàn **1 tụ hóa `1000µF – 2200µF / 10V` song song 1 tụ gốm `100nF`** ngay sát ngõ ra `OUT-5V` của `IP5306` trên PCB Carrier Board để gánh sụt áp vài chục ms lúc chuyển mạch Nguồn ↔ Pin.
  4. **Chống tự tắt tải nhẹ của `IP5306`:** Giữ dòng tiêu thụ nhánh `OUT-5V >= 60 mA` (ESP32-S3 bật Wi-Fi + đèn nền TFT mức giảm sáng vẫn ăn `~120–180 mA`, **tuyệt đối không gọi `esp_deep_sleep_start()`**).

### 2.2. Bảng phân công chân GPIO chuẩn (`ESP32-S3-DevKitC-1 N16R8`)

> [!CAUTION]
> **Các chân cấm tuyệt đối trên bản `N16R8`:** `GPIO 35, 36, 37` (nội bộ OPI PSRAM 8MB); `GPIO 0, 3, 45, 46` (Strapping); `GPIO 19, 20` (USB D-/D+); `GPIO 43, 44` (UART0).

| GPIO | Tên nhãn PCB | Chiều / Giao thức | Mạch giao tiếp phần cứng | Mức tích cực / Trạng thái an toàn khi Boot |
| :---: | :--- | :--- | :--- | :--- |
| `GPIO 1` | `PIN_PWR_12V_SENSE` | Input (`Digital/ADC1`) | Cầu phân áp `12V -> 10kΩ / 3.3kΩ` + Diode ghim `3.3V` (hoặc `PC817`) | `HIGH` (`~2.97V`) = Có `12V`; `LOW` = Mất `12V` |
| `GPIO 2` | `PIN_FAN_CTRL` | Output *(Dự phòng)* | Đi sẵn pad ra `PC817 + IRLZ44N` cho quạt lạnh (hoặc jumper nối thẳng 12V) | `HIGH` = Bật quạt; `LOW` = Tắt quạt |
| `GPIO 4` | `PIN_DS18B20_DATA` | 1-Wire | Trở kéo lên `4.7kΩ` lên `3.3V`, header `XH2.54-3P` | Bus dữ liệu số 1-Wire |
| `GPIO 5` | `PIN_DOOR_SENSOR` | Input (`INPUT_PULLUP`) | Công tắc từ `MC-38 (NC)` nối xuống `GND` + tụ lọc nhiễu `100nF` | `LOW` = Đóng nắp; `HIGH` = Mở nắp / Đứt dây |
| `GPIO 6` | `PIN_BUZZER` | Output | Trở `1kΩ` vào cực `B` của `S8050 (TO-92)`, còi `TMB12A03` + diode `1N4148` | `HIGH` = Kêu; `LOW` = Tắt (kéo trở `10kΩ` xuống GND nếu cần) |
| `GPIO 7` | `PIN_LED_STATUS` | Output | Trở `330Ω` nối LED `1206` báo trạng thái/cảnh báo | `HIGH` = Sáng; `LOW` = Tắt |
| `GPIO 8` | `I2C_SDA` | I2C Data | Header `XH2.54-4P` tới `SHT30` (`0x44`), có sẵn trở kéo lên `4.7kΩ–10kΩ` | Chuẩn I2C `100 kHz` (dây dài `<= 50cm` bọc xoắn) |
| `GPIO 9` | `I2C_SCL` | I2C Clock | Đi cặp với `GPIO 8` | Chuẩn I2C `100 kHz` |
| `GPIO 10` | `TFT_CS` | Output (`FSPI CS`) | Header 8/9 chân cắm màn hình `TFT 2.4" ILI9341` | `LOW` khi chọn chip |
| `GPIO 11` | `TFT_MOSI` | Output (`FSPI MOSI`) | Truyền dữ liệu ảnh/QR lên `ILI9341` | SPI `20–40 MHz` |
| `GPIO 12` | `TFT_SCK` | Output (`FSPI SCK`) | Xung nhịp SPI `ILI9341` | SPI `20–40 MHz` |
| `GPIO 13` | `TFT_MISO` | Input (`FSPI MISO`) | Dữ liệu trả về từ màn hình / cảm ứng mở rộng | SPI |
| `GPIO 14` | `TFT_DC` | Output | Chân `DC/RS` màn hình `ILI9341` | `HIGH` = Data; `LOW` = Command |
| `GPIO 15` | `PELTIER_EN` | Output | Nối chung `R_EN` + `L_EN` của `BTS7960`, **bắt buộc có trở kéo xuống `10kΩ` trên PCB** | `LOW` khi Boot/Reset (khóa cứng cầu H an toàn) |
| `GPIO 16` | `PELTIER_RPWM` | Output (`LEDC PWM`) | Chân `RPWM` của `BTS7960`, trở kéo xuống `10kΩ` | PWM `0..255` (`20–25 kHz`) chiều Làm lạnh |
| `GPIO 17` | `PELTIER_LPWM` | Output (`LEDC PWM`) | Chân `LPWM` của `BTS7960`, trở kéo xuống `10kΩ` | Luôn `= 0` ở chế độ chuẩn (khóa đảo chiều) |
| `GPIO 18` | `PIN_HUMIDIFIER` | Output | Kích LED `PC817` (qua trở `330Ω`) -> Gate `IRLZ44N` đóng mass bộ tạo ẩm `5V` | `LOW` khi Boot (trở kéo xuống `10kΩ` ở Gate MOSFET) |
| `GPIO 21` | `TFT_RST` | Output | Chân `RESET` phần cứng màn hình `ILI9341` | `HIGH` khi hoạt động |
| `GPIO 39` | `BTN_MODE` | Input (`INPUT_PULLUP`) | Nút `MODE` nối xuống `GND` (mạch 4 nút `6×6mm V3`) | Nhấn = `LOW`, Nhả = `HIGH` |
| `GPIO 40` | `BTN_UP` | Input (`INPUT_PULLUP`) | Nút `UP (+)` nối xuống `GND` | Nhấn = `LOW`, Nhả = `HIGH` |
| `GPIO 41` | `BTN_DOWN` | Input (`INPUT_PULLUP`) | Nút `DOWN (-)` nối xuống `GND` | Nhấn = `LOW`, Nhả = `HIGH` |
| `GPIO 42` | `BTN_OK` | Input (`INPUT_PULLUP`) | Nút `OK / SET` nối xuống `GND` | Nhấn = `LOW`, Nhả = `HIGH` |
| `GPIO 47` | `TFT_BL` | Output (`LEDC PWM`) | Điều khiển đèn nền màn hình (`100%` khi có 12V, hạ `30%` khi chạy UPS) | `HIGH` / PWM |

### 2.3. Quy chuẩn thiết kế PCB Carrier Board 2 lớp
1. **Kết cấu cắm module (Modular Carrier):** Dùng `Female Header 2.54mm` cho `ESP32-S3-DevKitC-1`, `Mini560`, `IP5306` và `TFT 2.4"`; dùng giắc khóa **`XH2.54`** có chiều chống cắm ngược cho `SHT30`, `DS18B20`, `MC-38`, `4 nút nhấn`, `Tạo ẩm 5V` và cáp tín hiệu `BTS7960`; dùng **Domino vặn vít chịu dòng `>= 15A`** cho đường `12V` vào/ra.
2. **Độ rộng đường mạch & Mass hình sao (Star Ground):**
   - Đường `12V` công suất (nếu đi qua PCB): rộng **`>= 4.0 mm`** ở cả 2 lớp hoặc mở mặt nạ hàn (*Solder Mask Opening*) để đắp thiếc.
   - Đường `5V` (`Mini560` / `IP5306`): rộng **`>= 1.2 – 1.5 mm`**.
   - Tách vùng phủ đồng `GND_POWER` (nhánh MOSFET tạo ẩm, quạt, nguồn 12V) và `GND_LOGIC` (ESP32-S3, SHT30, DS18B20), chỉ nối nhau tại **1 điểm gốc duy nhất (Star Point)** ngay chân tụ lọc nguồn đầu vào.
3. **In nhãn Silkscreen rõ ràng:** Ghi đầy đủ tên chân, cực tính `(+/-)`, trị số linh kiện, tên đề tài & **`NHÓM 32 — ĐỒ ÁN 1`** lên mặt Top PCB.

---

## 3. Máy Trạng Thái Hệ Thống & Luật Điều Khiển Vòng Kín (Vai trò 3)

### 3.1. Sơ đồ chuyển trạng thái (`SystemState`) & Thứ tự ưu tiên

Thứ tự ưu tiên xử lý mỗi chu kỳ từ cao xuống thấp: **`FAULT_FAILSAFE` (Mức 1 — Cao nhất) > `UPS_BATTERY_MODE` (Mức 2) > `DOOR_OPEN_HOLD` (Mức 3) > `NORMAL_CONTROL` (Mức 4)**.

```mermaid
stateDiagram-v2
    [*] --> INIT
    INIT --> FAULT_FAILSAFE: Lỗi SHT30/DS18B20 hoặc T_hot >= 65°C
    INIT --> UPS_BATTERY_MODE: GPIO1 == LOW (Mất 12V)
    INIT --> NORMAL_CONTROL: Cảm biến OK & Có 12V

    NORMAL_CONTROL --> FAULT_FAILSAFE: Mất cảm biến >= 3 chu kỳ hoặc T_hot >= 65°C
    NORMAL_CONTROL --> UPS_BATTERY_MODE: GPIO1 == LOW (lọc chống nhiễu 100ms)
    NORMAL_CONTROL --> DOOR_OPEN_HOLD: Mở nắp liên tục > 3s

    DOOR_OPEN_HOLD --> FAULT_FAILSAFE: Sự cố cảm biến / Quá nhiệt
    DOOR_OPEN_HOLD --> UPS_BATTERY_MODE: Mất 12V
    DOOR_OPEN_HOLD --> NORMAL_CONTROL: Đóng nắp (GPIO5 == LOW ổn định 500ms)

    UPS_BATTERY_MODE --> FAULT_FAILSAFE: Sự cố cảm biến / Quá nhiệt
    UPS_BATTERY_MODE --> NORMAL_CONTROL: Có lại 12V ổn định >= 2s (Soft-start tải)

    FAULT_FAILSAFE --> NORMAL_CONTROL: Cảm biến đọc hợp lệ >= 5 chu kỳ & T_hot <= 50°C
```

### 3.2. Luật điều khiển chế độ 1: `HYSTERESIS` (ON/OFF có vùng trễ)
- **Điều khiển Nhiệt độ (`PELTIER_RPWM`, `LPWM = 0`):**
  - Khi $T_{\text{box}} \ge T_{\text{set}} + \Delta T_{\text{hyst}}$ (mặc định $\Delta T_{\text{hyst}} = 0.5^\circ\text{C}$): Bật làm lạnh `PELTIER_EN = HIGH`, tăng mềm (*Soft-start* `50 PWM / giây`) lên `RPWM = 255`.
  - Khi $T_{\text{box}} \le T_{\text{set}} - \Delta T_{\text{hyst}}$: Hạ `RPWM = 0` (giữ `PELTIER_EN = HIGH`, chờ nhiệt hồi tự nhiên).
  - Trong vùng $[T_{\text{set}} - \Delta T_{\text{hyst}},\, T_{\text{set}} + \Delta T_{\text{hyst}}]$: Giữ nguyên trạng thái trước đó.
- **Điều khiển Độ ẩm (`PIN_HUMIDIFIER` — Áp dụng chung cho cả 2 chế độ):**
  - **Khóa trần chống đọng sương:** Nếu $RH_{\text{box}} \ge 85.0\%$ (`rh_max_safe`), **khóa cứng `PIN_HUMIDIFIER = LOW`** bất kể $RH_{\text{set}}$.
  - **Phun sương ngắt quãng (Burst Mode chống vọt lố ẩm):** Vì thùng nhỏ `6–8L` có độ trễ khuếch tán hơi sương, khi $RH_{\text{box}} \le RH_{\text{set}} - \Delta RH_{\text{hyst}}$ (mặc định $\Delta RH_{\text{hyst}} = 3.0\%$), bộ tạo ẩm không bật liền mạch mà chạy chu kỳ **`3 giây ON / 7 giây OFF`** cho đến khi $RH_{\text{box}} \ge RH_{\text{set}}$, lúc đó tắt hoàn toàn (`LOW`).

### 3.3. Luật điều khiển chế độ 2: `PID` (Điều xung PWM liên tục)
- **Chu kỳ lấy mẫu cố định:** $T_s = 1.0\,\text{s}$ (`1000 ms`). Tần số băm xung LEDC cho `BTS7960`: **`20 kHz`** (ngoài ngưỡng nghe tai người, không gây tiếng rít), độ phân giải `8-bit (0..255)`.
- **Sai lệch điều khiển làm lạnh:**
  $$e(k) = T_{\text{box}}(k) - T_{\text{set}}$$
  *(Lưu ý dấu: khi thùng đang nóng hơn ngưỡng đặt, $e(k) > 0 \Rightarrow$ cần tăng công suất làm lạnh `RPWM`).*
- **Công thức PID rời rạc có chống bão hòa tích phân (Clamping Anti-Windup) & lọc đạo hàm theo biến đo (Derivative-on-Measurement tránh giật xung khi đổi $T_{\text{set}}$):**
  - Khâu tỉ lệ: $P(k) = K_p \cdot e(k)$
  - Khâu đạo hàm (tính trên $-T_{\text{box}}$ để không vọt xung khi đổi setpoint):
    $$D(k) = -K_d \cdot \frac{T_{\text{box}}(k) - T_{\text{box}}(k-1)}{T_s}$$
  - Khâu tích phân có khóa Anti-Windup: Chỉ cộng dồn $I(k) = I(k-1) + K_i \cdot e(k) \cdot T_s$ khi đầu ra tổng chưa chạm biên bão hòa `[0, 255]` hoặc khi sai số $e(k)$ kéo đầu ra thoát khỏi biên bão hòa; đồng thời giới hạn cứng $I(k) \in [0, 200]$.
  - Đầu ra tổng: $u(k) = \text{clamp}(\text{round}(P(k) + I(k) + D(k)),\, 0,\, 255)$.
  - Vùng ngưỡng khởi động tối thiểu: Nếu $u(k) < 25$, gán `RPWM = 0` (công suất quá nhỏ không thắng được dòng rò nhiệt ngược qua viên sò Peltier); ngược lại xuất `RPWM = u(k)`, `LPWM = 0`.
- **Bộ tham số khởi điểm khuyến nghị (để tinh chỉnh thực nghiệm ở Bước 5):** `Kp = 65.0`, `Ki = 1.2`, `Kd = 40.0`.
- **Hành vi khi mở nắp (`DOOR_OPEN_HOLD`):**
  - Mở nắp `> 3s`: Tắt ngay bộ tạo ẩm (`HUM = LOW`), đóng băng khâu tích phân $I(k)$ (không cộng dồn khi nắp mở).
  - Mở nắp `> 10s`: Phát mã cảnh báo `DOOR_OPEN_TOO_LONG` + bíp còi ngắt quãng.
  - Mở nắp `> 30s`: Giới hạn trần `RPWM <= 80` (hoặc tắt `RPWM = 0`) để chống đóng tuyết/đọng nước ồ ạt trên lá nhôm lạnh do khí ẩm bên ngoài tràn vào.

### 3.4. Giao diện tại chỗ: Màn hình TFT `240×320`, Mã QR & 4 Nút nhấn
- **Bố cục màn hình chính (Landscape `320×240`):**
  - **Thanh tiêu đề trên (`28px`):** `BOX_N32_01` | Icon Wi-Fi/MQTT | Icon Nguồn `12V` hoặc `UPS PIN` | Chế độ `HYST` / `PID`.
  - **Nửa trái (`180px`):** Số lớn `T_box (°C)` & `RH_box (%)`, dòng nhỏ `Set: 15.0°C | 65%`, `T_hot: 42.1°C`, `PWM: 70%`, thanh trạng thái màu (`Xanh lá`: Normal, `Vàng`: Cảnh báo cửa/UPS, `Đỏ`: `FAULT_FAILSAFE`).
  - **Nửa phải (`130×130px` nền trắng viền `8px` Quiet Zone):** Mã **QR Code động** chứa URL:
    `{BASE_WEB_URL}/qr?box={box_id}&seq={last_seq}&h={first_16_hex_of_last_hash}`
    *(Ví dụ: `https://thunglanh32.web.app/qr?box=BOX_N32_01&seq=120&h=f1e5529b65fa6b0f` — cập nhật mỗi `30 giây` hoặc ngay khi có `EVENT` mới để quét cực nhạy ở khoảng cách `15–30 cm`).*
- **Quy ước 4 nút nhấn (`MODE`, `UP`, `DOWN`, `OK` — chống dội `30 ms`):**
  - Nhấn `MODE` tuần hoàn qua 4 mục chỉnh: `Xem chính` → `Chỉnh T_set (±0.5°C)` → `Chỉnh RH_set (±1.0%)` → `Đổi chế độ (HYSTERESIS / PID)`.
  - Nhấn `UP` / `DOWN` để tăng/giảm giá trị tạm thời trên màn hình (chặn biên theo [00_SYSTEM_SPEC.md](../00_SYSTEM_SPEC.md#L112-L124)).
  - Nhấn `OK` để lưu vào `NVS`, phát tiếng bíp `40 ms`, ghi 1 bản ghi `EVENT (CONFIG_CHANGED)` với `cmd_src = "LOCAL_BTN"` và bắn ngay lên MQTT để Web Dashboard đồng bộ tức thời. Nếu không bấm nút nào sau `10 giây`, tự hủy chỉnh sửa quay về màn hình chính.
- **Mẫu âm báo Buzzer (`GPIO 6`):**
  - Nhấn nút hợp lệ: `1 tiếng bíp 40 ms`.
  - Cảnh báo (`Warning` / `POWER_LOSS_12V`): `200 ms ON / 800 ms OFF` (tự ngắt âm sau 30s hoặc khi bấm `OK` để tắt tiếng tạm thời, LED cảnh báo vẫn nháy).
  - Sự cố (`Fault` — mất cảm biến / quá nhiệt `>= 65°C`): `3 tiếng bíp nhanh (150 ms ON / 150 ms OFF)` nghỉ `1s`, lặp liên tục tới khi hết lỗi.

---

## 4. Bảng KPI & Tiêu chí Nghiệm thu bắt buộc (Vai trò 1, 2, 3)

| Vai trò | Hạng mục bàn giao (Deliverable) | Chỉ số KPI đo lường đạt yêu cầu (Pass Criteria) | Hạn chót khuyến nghị |
| :--- | :--- | :--- | :---: |
| **Vai trò 1 (Cơ khí & Nhiệt)** | Thùng lạnh hoàn chỉnh `6–8L` + Cụm gá Peltier & Cảm biến | 1. Kín khí, không đọng sương ra mặt ngoài vỏ thùng.<br/>2. Sò chạy `100% PWM` ở phòng `28–30°C` kéo buồng rỗng giảm tối thiểu `12°C` trong `<= 20 phút`, nhiệt độ mặt nóng `DS18B20` giữ `< 58°C`.<br/>3. `SHT30` không bị tia sương bắn trực tiếp gây vọt `100% RH`. | Trước `05/01/2027` |
| **Vai trò 2 (Điện & PCB)** | Sơ đồ nguyên lý + File Gerber + Bo PCB Carrier 2 lớp đã hàn & test nguồn | 1. Đúng 100% bảng chân Mục 2.2 (0 chân chạm `GPIO 35, 36, 37` hay Strapping).<br/>2. Đặt in PCB **trước `05/01/2027`**.<br/>3. Test tải thực `5–6A` liên tục `30 phút` đường mạch không nóng rát; rút/cắm nguồn `12V` 10 lần mạch UPS chuyển sang pin an toàn, bộ tạo ẩm tự ngắt. | Đặt PCB: `<= 05/01/2027`<br/>Hàn xong: `<= 18/01/2027` |
| **Vai trò 3 (Nhúng ESP32-S3)** | Firmware tích hợp `ESP32-S3` chạy đa nhiệm không treo | 1. Vòng lặp điều khiển giữ đúng chu kỳ `1000 ms ± 20 ms` ngay cả khi rút cáp Wi-Fi/mất Broker.<br/>2. Hoạt động đúng cả 2 chế độ `HYSTERESIS` & `PID`, chuyển đổi mượt từ cả `4 nút nhấn` và `Web`.<br/>3. Vượt qua 100% bài test Fail-Safe: rút dây `SHT30`, rút `DS18B20`, hơ nóng `DS18B20 >= 65°C` đều khóa `PELTIER_EN = LOW` trong `<= 1s`.<br/>4. Mã QR trên TFT quét nhận link trên iOS/Android trong `< 2 giây`. | Bản chạy mạch thử: `<= 05/01/2027`<br/>Bản hoàn chỉnh: `<= 20/01/2027` |
