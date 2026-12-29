# NGUYÊN LÝ HOẠT ĐỘNG HỆ THỐNG & YÊU CẦU CHỈNH SỬA CHO CÁC VAI TRÒ

- **Ngày cập nhật:** `29/12/2026`
- **Người phê duyệt định hướng:** **Trương Tấn Duy** *(Nhóm trưởng — Phụ trách Điện tử & PCB)*
- **Vai trò tài liệu:** Tài liệu gốc duy nhất tại `docs/` chuẩn hóa **Nguyên lý hoạt động thực tế** của Thùng lạnh thông minh IoT (`BOX_N32_01`), đối tượng bảo quản, quy trình vận hành chuỗi lạnh và phiếu giao nhiệm vụ chỉnh sửa cho từng thành viên phụ trách.
- **Quy tắc điều phối bắt buộc:**
  > **LƯU Ý QUAN TRỌNG CHO CÁC THÀNH VIÊN:** Mọi chỉnh sửa liên quan đến lưu đồ thuật toán, máy trạng thái, nút nhấn kích hoạt, ngưỡng bảo vệ hoặc ánh xạ chân phần cứng sau khi đọc tài liệu này **bắt buộc phải trao đổi và thông qua Nhóm trưởng (Trương Tấn Duy)** trước khi chốt vào mã nguồn chính thức, bộ `SPECS/` hoặc báo cáo.

---

## 1. CẤU TRÚC 7 KHỐI CHỨC NĂNG & NGUYÊN LÝ HOẠT ĐỘNG TỔNG THỂ

### 1.1. Cấu trúc 7 khối thành phần chính của hệ thống
1. **Giao diện cài đặt & Giám sát:** Cụm `4 nút nhấn`, màn hình màu `TFT 2.4" ILI9341` (hiển thị theo 5 chế độ và mã QR phiên), kết hợp ứng dụng Web/Mobile điều khiển – xác nhận 2 chiều.
2. **Bộ điều khiển & Máy chủ IoT:** Vi điều khiển `ESP32-S3-DevKitC-1 N16R8` (`16MB Flash`, `8MB OPI PSRAM` — tuyệt đối cấm chạm `GPIO 35, 36, 37` của PSRAM và các chân Strapping `0, 3, 45, 46`) kết nối `MQTT Broker` và `Backend API Server`.
3. **Các chương trình & Dữ liệu:** Máy trạng thái bảo vệ ưu tiên (`Fail-Safe`), luật điều khiển `Hysteresis / PID-PWM`, bộ nhớ cấu hình `NVS`, bộ đệm ngoại tuyến `LittleFS (8MB)`, chuỗi băm `SHA-256` và `Smart Contract` trên Blockchain Testnet.
4. **Nguồn & Mạch động lực:** Nguồn tổ ong `12V–15A` (cầu chì `10A`, giắc `XT60`), hạ áp `Mini560 5.0V`, lưu điện `UPS IP5306` + pin `18650`, cầu H bán dẫn `BTS7960 43A`, mạch driver độc lập cho 2 quạt `12V` và mạch đóng cắt bộ tạo ẩm `5V`.
5. **Cơ cấu chấp hành nhiệt – ẩm:** Sò nhiệt điện `TEC1-12706` kèm khối nhôm dẫn nhiệt xuyên vách chống cầu nhiệt, tản nhiệt + quạt mặt nóng `90×90mm`, tản nhiệt + quạt tuần hoàn mặt lạnh `40×40mm`, bộ phun sương siêu âm `5V (108 kHz)`, còi `TMB12A03` (lái qua BJT `S8050`) và `LED` chỉ thị.
6. **Buồng bảo quản cách nhiệt:** Thùng cách nhiệt PU/XPS `6–8 Lít` có gioăng kín khí, bố trí vị trí đặt **Đá Gel tích lạnh (PCM)** và khay thu nước ngưng tụ tách biệt hoàn toàn với hộp điện tử khô bên ngoài.
7. **Các cảm biến đo lường – an toàn:** Cảm biến nhiệt – ẩm buồng lạnh `SHT30` (I2C, đặt ở vùng khí hồi tránh tia sương trực tiếp), đầu dò nhiệt mặt nóng `DS18B20` (1-Wire, áp sát gốc nhôm mặt nóng), công tắc từ `MC-38` thường đóng (`NC`, phát hiện mở nắp/đứt dây) và nhánh giám sát điện áp nguồn `12V` / pin `18650`.

---

### 1.2. Nguyên lý Cấp nguồn & Khóa liên động Tín hiệu Nguồn (`Power-Good GPIO Interlock`)
- **Phân nhánh nguồn vật lý:**
  - Khi cắm nguồn tại chỗ (`220V AC → Nguồn tổ ong 12V–15A` qua giắc `XT60`), đường `12V` cấp cho cầu H `BTS7960` và mạch driver của 2 quạt `12V`.
  - Đường hạ áp `Mini560 (5.0V)` chia làm 2 nhánh: **(1) Nhánh trước UPS** cấp cho mạch tạo ẩm siêu âm `5V` (tự ngắt cứng khi mất điện lưới); **(2) Nhánh qua `UPS IP5306` (+ pin `18650` & tụ bù chống sụt áp)** nuôi `ESP32-S3`, màn hình `TFT 2.4"`, cụm cảm biến và còi/LED.
  - **Ràng buộc chống tự ngắt `IP5306`:** IC `IP5306` tự ngắt ngõ ra `5V` nếu dòng tải `< 45–50 mA` quá `32 giây`; do đó `ESP32-S3` khi chạy pin chỉ hạ sáng đèn nền màn hình và giãn chu kỳ truyền tin, **tuyệt đối không gọi `Deep Sleep` / `Light Sleep` sâu** làm tụt dòng dưới ngưỡng giữ tải.
- **Khóa liên động bằng chân `GPIO` nhận biết nguồn `12V` (`PIN_PWR_12V_SENSE`):**
  1. **Chỉ cho phép chạy tải khi `ESP32-S3` xác nhận có nguồn ổn định:** Sò Peltier và 2 quạt **không tự chạy ngay** khi vừa cắm điện. `ESP32-S3` đọc chân `GPIO` báo nguồn `12V`, lọc chống nhiễu xác nhận mức `HIGH` ổn định liên tục (`>= 500–1000 ms`) mới mở khóa cho phép quy trình khởi động sò + quạt, đồng thời chuyển màn hình `TFT` sang **Hình nền / Giao diện Cắm nguồn (`AC Docking Theme`, độ sáng 100%)**.
  2. **Kiểm tra xác nhận mất nguồn thật sự trước khi chuyển chế độ:** Khi chân `GPIO` báo nguồn tụt xuống `LOW`, `ESP32-S3` lấy mẫu kiểm tra liên tiếp (`debounce >= 150–300 ms`) để phân biệt sụt áp thoáng qua khi đóng tải với **mất nguồn `12V` thật sự**. Chỉ khi xác nhận mất nguồn thật mới khóa cứng toàn bộ chân điều khiển sò + driver 2 quạt + tạo ẩm về `LOW`, chuyển sang dùng pin `18650` và **đổi hình nền màn hình `TFT` sang Giao diện Pin Di chuyển (`Battery Transit Theme`, hạ độ sáng đèn nền tiết kiệm năng lượng)**.

*(Ghi chú: Bảng ánh xạ số chân GPIO cuối cùng đang chờ Nhóm trưởng Trương Tấn Duy chốt — Firmware bắt buộc khai báo tập trung trong `pins.h`).*

---

### 1.3. Quy trình Vận hành Thực tế có Kiểm tra Đá Gel, Setup Sớm & Chu trình Xuất kho

Để giữ nhiệt ổn định ở mức sâu (ví dụ vắc-xin `10.0°C`) cả lúc chờ tại kho lẫn suốt quãng đường rút điện vận chuyển, hệ thống phối hợp **Đá Gel tích lạnh (PCM) + Điều khiển vòng kín Sò Peltier** qua 4 giai đoạn:

1. **Giai đoạn 1 — Cắm sạc & Kiểm tra điều kiện có Đá Gel (`Gel-Pack Check`):**
   - Khi vừa cắm nguồn `12V` (nhiệt độ ban đầu trong thùng còn cao hoặc bất kỳ), `ESP32-S3` đọc `T_box` qua `SHT30` để đánh giá:
     - Nếu `T_box` đang cao gần nhiệt độ môi trường (ví dụ `> 23–24°C`) và chưa ghi nhận thao tác nạp đá gel: hệ thống **chưa bật sò Peltier và chưa bật quạt**, màn hình nhắc nhân viên *"Mở nắp đặt đá gel tích lạnh"*.
     - `ESP32-S3` xác nhận **đã có đá gel** thông qua tổ hợp **Cảm biến nắp (`MC-38` ghi nhận chu trình Mở → Đóng kín)** kết hợp **Độ suy giảm nhiệt độ thực tế bên trong khoang (`SHT30` ghi nhận nhiệt độ hạ xuống rõ rệt sau khi đóng nắp, hoặc `T_box` vốn đã mát dưới ngưỡng nhận diện)** *(có hỗ trợ thao tác nhấn xác nhận thủ công khi cần)*.

2. **Giai đoạn 2 — Làm lạnh Vòng kín, Giữ chuẩn & Quét QR Mở App Setup Sớm (`Active Holding & Early Setup`):**
   - **Làm lạnh & Giữ chuẩn:** Ngay khi xác nhận **Có nguồn `12V` + Đã có đá gel**, `ESP32-S3` kích hoạt driver quạt và cầu H `BTS7960` chạy thuật toán vòng kín (`PID-PWM 20 kHz` hoặc `HYSTERESIS`) kéo khoang về ngưỡng đặt `T_set` (ví dụ `10.0°C`) và giữ ổn định tại đó (sò Peltier gánh toàn bộ nhiệt rò qua vách để đá gel không bị tan hao hụt). Khi `T_box` vào dải ổn định (`|T_box - T_set| <= ±0.5°C`), thùng **bật sáng đèn LED báo đạt chuẩn + hiện trạng thái Xanh lá `ĐÃ ĐÁP ỨNG — SẴN SÀNG` + phát bíp nhẹ**.
   - **Quét QR mở App Setup sớm (Tận dụng thời gian chờ làm lạnh / giữ chuẩn):**
     - Ngay trong lúc thùng đang kéo nhiệt hoặc khi đang giữ chuẩn ở Giai đoạn 2, nhân viên nhấn nút gọi mã QR trên thùng để **quét mở App Setup chuyến hàng sớm**: cấu hình Wi-Fi kho (nếu kho mới), chọn đúng chế độ bảo quản (VD: `Vắc-xin 10.0°C / Tắt ẩm` — tránh chạy nhầm cấu hình chuyến trước), khai báo sẵn mã lô hàng / người nhận và nhấn **Lưu Setup** (kiểm tra thông suốt kết nối Máy chủ trước khi lấy vắc-xin ra khỏi tủ bảo quản chính; đơn hàng chuyển sang trạng thái *"Chờ bỏ mẫu"*).

3. **Giai đoạn 3 — Kích hoạt "Chuẩn bị Xuất kho" (`Sub-cool Boost → Thổi nguội mặt nóng → Ping → Chốt QR Xuất kho`):**
   - Khi thùng đã `ĐÃ ĐÁP ỨNG` và nhân viên bấm **"Chuẩn bị Xuất kho"** *(trên nút cứng của thùng hoặc từ trang App vừa mở sẵn)*:
     - **Bước 3a — Nhích lạnh dự trữ (`Sub-cool Boost`):** Sò Peltier tăng công suất kéo nhích nhiệt độ khoang xuống thấp hơn `T_set` một khoảng nhỏ an toàn (ví dụ hạ thêm `~0.8–1.0°C` xuống `~9.0°C` trong thời gian ngắn) để dự trữ độ lạnh bù cho lúc mở nắp xếp mẫu.
     - **Bước 3b — Ngắt sò, Tắt quạt lạnh & Quạt nóng thổi nguội (`Thermal Bridge Elimination`):** Hệ thống ngắt sò Peltier (`RPWM = 0`), **dùng driver tắt ngay quạt tuần hoàn mặt lạnh (`40mm`) bên trong buồng** (ngăn quạt lạnh thổi hơi ấm dẫn ngược vào khoang), đồng thời **giữ driver quạt mặt nóng (`90mm`) chạy tối đa** thổi nguội đế nhôm mặt nóng xuống ngưỡng an toàn (`T_hot <= 40.0°C` hoặc hết thời gian chờ tối đa `45–60 giây`).
     - **Bước 3c — Phát tín hiệu `PING`, Xếp mẫu & Quét chốt QR Xuất kho (`2 giây`):** Còi phát tiếng **`PING`** → nhân viên mở nắp đặt mẫu vắc-xin vào (`< 10 giây`), đóng khít nắp. Vì đơn hàng đã Setup sẵn ở Giai đoạn 2, lúc này nhân viên **không phải gõ lại cấu hình**: chỉ quét nhanh **Mã QR Động mới** trên màn hình để **khóa số thứ tự `seq` + `SHA-256` sau lần đóng nắp cuối + tọa độ GPS xuất phát** lên Máy chủ, rồi rút giắc `XT60` lên đường ngay.

4. **Giai đoạn 4 — Di chuyển bằng Pin UPS & Bàn giao Đầu cuối:**
   - Rút giắc `XT60` → `ESP32-S3` xác nhận mất nguồn `12V` thật → đổi hình nền Pin; đá gel bên trong giữ nhiệt thụ động ổn định quanh `10°C` (không bị cầu nhiệt mặt nóng dội ngược); vi điều khiển tiếp tục đo cảm biến mỗi `10 giây`, giám sát mở nắp/lệch nhiệt, nối tiếp chuỗi băm **`SHA-256`** lưu vào `LittleFS` cho tới khi đồng bộ và xác thực bàn giao tại điểm nhận.

---

### 1.4. Phân loại Đối tượng Bảo quản & Giải pháp Chế độ Độ ẩm (`RH_set = OFF` vs `40..80%`)

- **Hiện tượng vật lý:** Trong buồng kín `8 Lít` ở `30°C, 75% RH`, lượng hơi nước chỉ khoảng `~0.18g` nhưng điểm sương ở `~23–24°C`; khi hạ xuống `10°C`, `%RH` tự tăng lên `85–95%` và ngưng tụ trên tản nhiệt lạnh. Cơ cấu chấp hành ẩm của thùng là **phun sương siêu âm 1 chiều tăng ẩm**.
- **Bảng định vị đối tượng bảo quản (Phục vụ cấu hình & thuyết minh phản biện):**
  > **Nguyên tắc phản biện bắt buộc:** Tuyệt đối **không** thuyết minh rằng dùng phun sương siêu âm cho vắc-xin, túi máu hay nội tạng.

| Nhóm đối tượng bảo quản | Yêu cầu môi trường thực tế | Cấu hình `RH_set` trên thiết bị |
| :--- | :--- | :--- |
| **1. Vắc-xin, túi máu, ống mẫu xét nghiệm kín** *(hoặc mô phỏng chuỗi lạnh tạng bảo quản tĩnh SCS trong túi dịch vô trùng `2–8°C`)* | Đựng trong lọ/túi kín vô trùng; **cấm phun sương** để tránh đọng nước ướt nhãn, mốc nắp hoặc nhiễm khuẩn. Chỉ cần ổn định nhiệt chính xác + giám sát đọng sương + chống mở nắp. | **`RH_set = OFF` (`0.00`)**<br/>*(Khóa cứng phun sương, tắt báo lỗi thiếu ẩm)* |
| **2. Dược liệu tươi, nông sản cao cấp, nấm tươi, hoa, đĩa thạch nuôi cấy** *(VD: đông trùng hạ thảo tươi, sâm tươi ở `12–18°C`)* | Tiếp xúc không khí mát, dễ bay hơi mất nước / khô mặt thạch / héo sụt cân. Cần **bù ẩm chủ động** kết hợp làm mát. | **`RH_set ∈ [40.0, 80.0]%`**<br/>*(Phun sương ngắt quãng `Burst 3s ON / 7s OFF`, khóa trần `85% RH`)* |

- **Quy tắc xử lý phần mềm khi chọn `RH_set = OFF` (`0.00`):**
  - Đặt ngay dưới nấc `40%` trong menu nút nhấn và trên App Config; giữ nguyên kiểu số thực `0.00` nên **tương thích 100% với cấu trúc bản ghi `SHA-256` không cần thêm/bớt trường**.
  - Khóa cứng `PIN_HUMIDIFIER = LOW`, vô hiệu hóa cảnh báo `HUM_OUT_OF_RANGE`, chỉ cảnh báo đọng sương cực hạn (`RH_box >= 90%`) và tự tắt quạt lạnh `40mm` khi sò nghỉ để tránh thổi ẩm ngưng tụ bay hơi ngược vào buồng.

---

### 1.5. Nguyên lý Mã QR Động kiểu OTP (`30–60s`) & Luồng `Quét QR → Config → Lưu → Xác nhận Đơn`

- **Không hiển thị QR thường trực:** Màn hình mặc định **ẩn mã QR**. Mã QR hoạt động như **mã xác thực phiên trong game / OTP**:
  - Chỉ sinh mã mới khi nhân viên **nhấn nút gọi QR** (khi Setup sớm ở Giai đoạn 2, chốt xuất kho ở Giai đoạn 3, hoặc bàn giao ở điểm nhận).
  - Mỗi mã QR chứa **`box_id` (gắn liền UID của chip `ESP32-S3`)**, **giao thức kết nối**, chỉ số `seq`, tiền tố `SHA-256` và **mã token phiên tự đổi / hết hạn sau `30–60 giây`**.
- **Quy trình kết nối Config nhanh & Chứng nhận Máy chủ (`Server-Acked QR Flow`):**
  1. **Khi thùng chưa có Wi-Fi / quên Wi-Fi (tại kho mới hoặc tại điểm nhận cuối):**
     - Nhân viên bấm nút gọi QR → `ESP32-S3` thấy đang `OFFLINE` nên tự bật kênh phát cục bộ (`SoftAP + Captive Portal DNS`) và hiển thị **QR Kết nối Config** (`60s`).
     - Nhân viên quét QR → điện thoại tự mở **Trang Config Nhanh** trên `ESP32-S3` → chọn/nhập Wi-Fi tại chỗ rồi nhấn **LƯU**.
     - Ngay khi nhấn Lưu: `ESP32-S3` kết nối vào Wi-Fi mới, **đẩy bù 100% các lô dữ liệu `/sync` từ `LittleFS` lên Máy chủ** và nhận về **`server_ack_code` (mã chứng nhận Máy chủ đã nhận đủ chuỗi dữ liệu tới `seq` hiện tại)**.
     - Có `server_ack_code` hợp lệ, trang Config mới mở khóa dẫn nhân viên sang **Trang Xác nhận Đơn hàng & Kiểm định Blockchain**.
  2. **Khi thùng đã Online sẵn với Máy chủ:**
     - Nhấn nút tạo QR → `ESP32-S3` đồng bộ bản ghi mới nhất lên Máy chủ để lấy **`server_ack_code`** nhúng trực tiếp vào mã QR động (`30–60s`).
     - *Nhịp 1 (Setup sớm ở Giai đoạn 2):* Quét QR → vào trang Config/Setup chuyến → nhấn **Lưu** để gán đơn nháp và áp ngưỡng làm lạnh.
     - *Nhịp 2 (Chốt xuất kho ở Giai đoạn 3 sau khi bỏ mẫu đóng nắp):* Quét QR OTP mới → 1 chạm chốt xuất kho kèm GPS điện thoại và kích hoạt neo đỉnh lô lên Smart Contract Blockchain.

---

### 1.6. Phân chia 5 Chế độ Hiển thị Màn hình `TFT 2.4" (320×240)`

| Chế độ màn hình | Điều kiện kích hoạt | Nội dung bắt buộc thể hiện trên màn hình |
| :--- | :--- | :--- |
| **1. Mặc định Cắm nguồn (`AC Docking View`)** | `GPIO` xác nhận có nguồn `12V` thật & không có sự kiện đè | **Không hiện QR.** Hình nền sáng (`100%` đèn nền). Hiện số lớn `T_box`, `RH_box` (hoặc `ẨM: TẮT`), trạng thái Đá Gel (`Chờ bỏ đá` / `Đã có đá`), trạng thái Setup đơn, tiến độ (`Đang kéo nhiệt` / `ĐÃ ĐẠT CHUẨN`), `T_hot`, `%PWM`, icon Wi-Fi & `12V`. |
| **2. Mặc định Chạy Pin (`UPS Transit View`)** | `GPIO` xác nhận mất nguồn `12V` thật (đang vận chuyển) | **Không hiện QR.** Đổi sang hình nền tối giản tiết kiệm pin (`15–30%` đèn nền). Hiện chữ cực lớn `T_box`, trạng thái nắp (`NẮP KÍN`), mức pin `18650`, bộ đếm số bản ghi `seq` đang lưu trong `LittleFS`. |
| **3. Menu Cài đặt tại chỗ (`Local Config Menu`)** | Nhấn ngắn phím `MODE` | Khung chỉnh từng mục: `T_set` → `RH_set (OFF / 40..80%)` → `PID / HYSTERESIS`. Nhấn `OK` lưu `NVS` (tự thoát về màn hình mặc định sau `10s` không thao tác). |
| **4. Phiên Mã QR Động (`Dynamic OTP QR View`)** | Nhấn phím gọi QR hoặc ở bước `PING` xuất kho | Khung QR lớn độ tương phản cao ở trung tâm + `Device ID` + nhãn giao thức (`WIFI CONFIG` hoặc `SERVER VERIFIED`) + **đồng hồ đếm ngược `30–60s`** (hết giờ tự ẩn QR về màn hình mặc định). |
| **5. Màn hình Sự kiện & Cảnh báo (`Event / Alarm Overlay`)** | Có sự kiện quy trình hoặc cảnh báo an toàn | **Đè ưu tiên lên màn hình mặc định (kể cả khi đang chạy Pin):**<br/>• *Xanh dương:* `Đang nhích lạnh bù / Đang thổi nguội mặt nóng...` → `PING! Mở nắp bỏ mẫu & Quét QR chốt xuất`.<br/>• *Vàng chớp:* `ĐÓNG NẮP NGAY (>10s)!` hoặc `CẢNH BÁO LỆCH NHIỆT ĐỘ MẪU!`.<br/>• *Đỏ toàn màn hình:* `NGẮT KHẨN CẤP FAIL-SAFE` (ghi rõ lỗi `SHT30`, `DS18B20` hoặc `Quá nhiệt mặt nóng >= 65°C`). |

---

### 1.7. Bảo toàn Chuỗi băm `SHA-256`, Thời gian thực & Định hướng Phản biện Mở rộng
- **Giữ nguyên chuẩn băm công khai `SHA-256`** nối tiếp từng bản ghi trên `ESP32-S3` và neo mã băm đỉnh lô (`Batch Tip Hash`) lên Smart Contract Blockchain Testnet để bất kỳ bên nhận / kiểm định nào cũng tự đối chiếu độc lập được.
- **Bảo toàn ngữ cảnh sự kiện & thời gian:** Chuỗi dữ liệu băm ràng buộc đầy đủ ngữ cảnh sự kiện (`event_name`, `cmd_src`); khi khởi động lại lúc mất Wi-Fi (chưa có `NTP`), đọc mốc `last_ts` cuối cùng trong `LittleFS` cộng dồn `uptime` (`ts_synced = false`) để trục thời gian không bao giờ nhảy lùi về `0`.
- **Ghi chú giới hạn PoC & Hướng phát triển thương mại (Phục vụ hỏi đáp Hội đồng):**
  - *Giám sát quá hạn hành trình (`Watchdog ETA`):* Máy chủ có thể đặt hạn chót thời gian dự kiến của chặng giao để cảnh báo nếu thùng quá giờ chưa báo danh tại điểm nhận.
  - *Nâng cấp phần cứng bản thương mại:* Bổ sung cảm biến ánh sáng bên trong khoang kín (chống dùng nam châm ngoài đánh lừa công tắc từ `MC-38`), hộc hạt hút ẩm Silica Gel có quạt mini (điều khiển ẩm 2 chiều), pin động lực `12V LiFePO4` (duy trì chạy sò chủ động trên xe) và module `4G/NB-IoT + GPS` độc lập.

---

## 2. PHIẾU YÊU CẦU KIỂM TRA & CHỈNH SỬA (GIAO TỪNG NGƯỜI PHỤ TRÁCH)

### YÊU CẦU #1 — Rà soát & Thiết kế lại Máy trạng thái (`FSM`), Lưu đồ & Luật Điều khiển Vòng kín
- **Người phụ trách chính:** **Vai trò 3 — Lê Quý Thiện** *(Lập trình Nhúng `ESP32-S3`)*, phối hợp vẽ lưu đồ báo cáo với **Vai trò 5 — Võ Thanh Thư**.
- **Đầu mối phê duyệt:** **Nhóm trưởng Trương Tấn Duy** *(Bắt buộc trao đổi với Nhóm trưởng trước khi chốt phím bấm, thêm trạng thái vào `00_SYSTEM_SPEC.md` hoặc đổi chân driver quạt)*.
- **Các hạng mục bắt buộc kiểm tra và sửa lại:**
  1. **Cập nhật Lưu đồ Máy trạng thái & Thứ tự ưu tiên Cảnh báo (`CRITICAL` khi vẽ Lưu đồ):**
     - **Tuyệt đối không** để trạng thái chạy pin (`UPS_BATTERY_MODE`) đè lên mã cảnh báo an toàn mẫu! Suốt quá trình xách thùng di chuyển bằng pin (luôn không có `12V`), nếu gom vào 1 biến `alarm_code` ưu tiên báo `POWER_LOSS_12V` trước thì lỗi **Mở nắp quá `10 giây` (`DOOR_OPEN_TOO_LONG`)** và **Nhiệt độ vắc-xin vượt ngưỡng (`TEMP_OUT_OF_RANGE`)** sẽ bị che khuất.
     - **Yêu cầu sửa trong Lưu đồ & Code:** Tách riêng `PowerState` (`AC_12V` / `UPS_BATTERY`) khỏi `AlarmCode`. Thứ tự ưu tiên xét `AlarmCode` bắt buộc là:
       `Lỗi phần cứng Fail-Safe (Quá nhiệt >= 65°C, Đứt SHT30/DS18B20)` **`>`** `Mở nắp quá lâu (> 10s)` **`>`** `Lệch ngưỡng nhiệt độ bảo quản` **`>`** `Lệch ngưỡng ẩm (chỉ khi RH_set != OFF)` **`>`** `Rút nguồn 12V đột ngột khi chưa bấm Xuất kho`.
  2. **Bổ sung Khóa liên động Nguồn `GPIO` & Kiểm tra Đá Gel vào pha Khởi động làm lạnh:**
     - Chỉ cho phép bật sò + quạt khi `GPIO` nguồn `12V` ổn định VÀ đã qua bước xác nhận có đá gel (dựa trên sự kiện đóng/mở nắp `MC-38` + độ giảm nhiệt `SHT30`).
  3. **Bổ sung Chu trình Xuất kho & Điều khiển Độc lập Driver 2 Quạt:**
     - Phần cứng **có driver điều khiển quạt**, nên ở pha thổi nguội trước khi rút điện (`Safe-Undock`): bắt buộc viết logic **ngắt sò (`RPWM = 0`) + TẮT quạt tuần hoàn mặt lạnh (`40mm`) + BẬT 100% quạt tản mặt nóng (`90mm`)**.
     - **Lưu ý ngưỡng thoát thổi nguội:** Không đặt cứng `T_hot <= 35.0°C` (ngày nóng `33–34°C` sẽ treo). Đặt điều kiện thoát kép: `T_hot <= 40.0°C` (hoặc `<= T_amb + 5°C`) **HOẶC** hết thời gian chờ tối đa `45–60 giây` → phát còi `PING` cho bỏ mẫu & hiện QR chốt xuất kho.
  4. **Bổ sung nấc `RH_set = OFF (0.00)`** để tắt phun sương & tắt cảnh báo lệch ẩm khi vận hành chế độ Y tế / Vắc-xin `10°C`.
  5. **Tổ chức lại giao diện `TFT 2.4"` theo đúng 5 chế độ màn hình** ở Mục `1.6` (đổi hình nền theo xác nhận nguồn `12V` / Pin, ẩn QR mặc định, chỉ bật QR OTP đếm ngược `30–60s` khi gọi, không dùng `Deep Sleep` gây sập `IP5306`).

---

### YÊU CẦU #2 — Cập nhật Luồng Mã QR OTP 2 Nhịp (Setup Sớm & Chốt Xuất/Nhận), Trang Config Nhanh & Chuỗi Băm `SHA-256`
- **Người phụ trách chính:** **Vai trò 4 — Trần Trọng Nhân** *(Backend & Blockchain)* phối hợp **Vai trò 3 — Lê Quý Thiện** & **Vai trò 5 — Võ Thanh Thư** *(Web/Mobile UI)*.
- **Đầu mối phê duyệt:** **Nhóm trưởng Trương Tấn Duy**.
- **Các hạng mục bắt buộc kiểm tra và sửa lại:**
  1. **Giữ nguyên thuật toán `SHA-256` công khai**, kiểm tra bổ sung ràng buộc toàn vẹn cho `event_name` / `cmd_src` và xử lý nối tiếp `ts = last_ts + uptime` khi `ts_synced == false`.
  2. **Chuẩn hóa Token QR Động (`30–60s`) kèm `server_ack_code` & Hỗ trợ 2 nhịp quét tại kho xuất:**
     - *Nhịp 1 (Setup sớm ở Giai đoạn 2):* Quét QR mở App cài Wi-Fi (nếu cần), áp ngưỡng `T_set / RH_set`, tạo bản nháp chuyến hàng (`WAITING_FOR_SAMPLE`) và kích hoạt được lệnh *"Chuẩn bị Xuất kho"* ngay từ App.
     - *Nhịp 2 (Chốt xuất kho ở Giai đoạn 3 sau tiếng `PING` & đóng nắp):* Quét QR OTP mới đã gắn `seq` sau lần đóng nắp cuối + `server_ack_code` → 1 chạm chốt xuất kho kèm GPS và neo lô Blockchain.
  3. **Làm rõ luồng tại Điểm nhận khi thùng quên/mất Wi-Fi (`Quét QR → Config → Lưu → Đồng bộ xong → Xác nhận Đơn`):**
     - Quét QR trên thùng → vào **Trang Config Nhanh** của `ESP32-S3` → nhập Wi-Fi & bấm **Lưu** → chờ `ESP32-S3` đẩy hết 100% lô `/sync` từ `LittleFS` lên Server và lấy `server_ack_code` (hiện thanh tiến độ đồng bộ, khóa nút Verify khi đang đẩy dở) → tự động dẫn sang **Trang Xác nhận Đơn hàng & Kiểm định Blockchain**.

---

### YÊU CẦU #3 — Đồng bộ Thuyết minh Báo cáo & Sổ tay Vận hành Nhân viên
- **Người phụ trách chính:** **Vai trò 5 — Võ Thanh Thư** *(Báo cáo & QA)* + **Vai trò 1 — Cao Minh Thiện** *(Cơ khí – Nhiệt)*.
- **Đầu mối phê duyệt:** **Nhóm trưởng Trương Tấn Duy**.
- **Các hạng mục cần đồng bộ:**
  1. Đưa rõ nguyên lý phối hợp **Đá Gel tích lạnh + Sò Peltier**, bảng phân loại 2 nhóm đối tượng bảo quản (Y tế tắt ẩm vs. Dược liệu tươi bù ẩm) và giới hạn thời gian giữ nhiệt thụ động khi rút nguồn `12V` vào thuyết minh cơ – nhiệt.
  2. Cập nhật lại lưu đồ tổng thể và tờ hướng dẫn nhân viên (`infographic_quy_trinh_thung_lanh.html`) theo đúng trình tự mới: `Cắm sạc & Kiểm tra Đá Gel → Giữ nhiệt chuẩn & Quét QR Setup đơn sớm → Bấm Chuẩn bị xuất kho (Nhích lạnh bù + Tắt quạt lạnh, bật quạt nóng thổi nguội) → Ping bỏ mẫu → Quét QR OTP chốt xuất & Rút dây → Di chuyển bằng Pin UPS → Bàn giao (Quét QR Config Wi-Fi → Lưu đồng bộ → Xác thực Blockchain)`.
