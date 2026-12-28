# ĐẶC TẢ MÔ PHỎNG (SIMULATOR), KỊCH BẢN NGHIỆM THU & MA TRẬN KPI TOÀN NHÓM

- **Mã tài liệu:** `HUMAN-SPEC-04`
- **Tham chiếu Đặc tả Mẹ:** [00_SYSTEM_SPEC.md](../00_SYSTEM_SPEC.md) (`v1.0.0`)
- **Đối tượng áp dụng & Tính KPI:** Toàn bộ **5 thành viên Nhóm 32** (công cụ gỡ phụ thuộc phần cứng & khung chấm điểm nghiệm thu thực nghiệm cho Báo cáo Đồ án 1).

---

## 1. Đặc tả Bộ Mô phỏng Vật lý & Giao thức (`ColdBox Simulator`)

### 1.1. Mục đích cốt lõi
Giúp **Vai trò 4 (Backend/Blockchain)** và **Vai trò 5 (Frontend/QA)** có ngay một "thùng lạnh ảo" phát dữ liệu MQTT, tính chuỗi băm `SHA-256`, lưu đệm Offline và phản hồi lệnh `CMD` **giống hệt 100% ESP32-S3 thật** ngay từ khi mạch phần cứng còn đang lắp ráp hoặc chờ in PCB.

### 1.2. Mô hình Vật lý Rời rạc (Chu kỳ mô phỏng $\Delta t = 1.0\,\text{s}$)
Bộ Simulator cập nhật các biến trạng thái vật lý ở mỗi bước $\Delta t$ (hỗ trợ hệ số tua nhanh thời gian `time_warp` = `1x`, `5x`, `10x` để test kịch bản 30 phút chỉ trong 3 phút):

1. **Nhiệt độ mặt nóng sò Peltier ($T_{\text{hot}}$):**
   $$T_{\text{hot}}(k+1) = T_{\text{hot}}(k) + \frac{\Delta t}{\tau_{\text{hot}}} \left[ T_{\text{amb}} + K_{\text{hot}} \cdot \left(\frac{\text{RPWM}}{255}\right) - \eta_{\text{fan}} \cdot (T_{\text{hot}}(k) - T_{\text{amb}}) - T_{\text{hot}}(k) \right]$$
   - Khi quạt mặt nóng chạy bình thường ($\eta_{\text{fan}} = 1.0$): ở `RPWM = 255`, $T_{\text{hot}}$ tiệm cận `~48–52°C`.
   - Khi tiêm lỗi hỏng quạt mặt nóng ($\eta_{\text{fan}} = 0.0$): $T_{\text{hot}}$ tăng nhanh vượt **`65.0°C`** trong `~25 giây` để kích hoạt `ERR_HOT_OVERHEAT` & `FAULT_FAILSAFE`.

2. **Nhiệt độ buồng lạnh ($T_{\text{box}}$):**
   $$T_{\text{box}}(k+1) = T_{\text{box}}(k) + \frac{\Delta t}{\tau_{\text{box}}} \left[ -Q_{\text{cool}}\left(\frac{\text{RPWM}}{255}\right) + k_{\text{leak}} \cdot (T_{\text{amb}} - T_{\text{box}}(k)) + k_{\text{door}} \cdot \mathbb{I}_{\text{door}} \cdot (T_{\text{amb}} - T_{\text{box}}(k)) \right] + w_T(k)$$
   - Mặc định: $T_{\text{amb}} = 29.0^\circ\text{C}$, hằng số thời gian thùng $\tau_{\text{box}} = 180\,\text{s}$, công suất kéo lạnh cực đại hạ được tới `~8–10°C`, nhiễu đo cảm biến nhỏ $w_T \in [-0.03, +0.03]^\circ\text{C}$. Khi mở nắp ($\mathbb{I}_{\text{door}} = 1$), hệ số thất thoát nhiệt tăng gấp `6 lần`.

3. **Độ ẩm tương đối buồng lạnh ($RH_{\text{box}}$ — Có mô phỏng tương tác chéo Nhiệt – Ẩm):**
   $$RH_{\text{box}}(k+1) = \text{clamp}\Big( RH_{\text{box}}(k) - \alpha_{T\to RH} \cdot (T_{\text{box}}(k+1) - T_{\text{box}}(k)) + K_{\text{hum}} \cdot \mathbb{I}_{\text{hum}} - k_{\text{cond}} \cdot \max(0, RH_{\text{box}}(k) - 75) + k_{\text{door\_rh}} \cdot \mathbb{I}_{\text{door}} \cdot (RH_{\text{amb}} - RH_{\text{box}}(k)),\; 20.0,\; 99.0 \Big)$$
   - Thể hiện đúng hiện tượng vật lý thực tế: khi $T_{\text{box}}$ hạ xuống ($\Delta T < 0$), độ ẩm tương đối `%RH` tự tăng lên ($\alpha_{T\to RH} \approx 1.4\,\%/^\circ\text{C}$).

### 1.3. 8 Kịch bản Tiêm lỗi Chuẩn trên Simulator
Simulator phải cho phép gõ lệnh CLI hoặc gọi tham số chạy tự động 8 kịch bản sau:

| Mã kịch bản | Tên kịch bản mô phỏng | Hành vi kỳ vọng của Hệ thống (Simulator + Backend + Web) |
| :---: | :--- | :--- |
| `SCEN_01` | Vận hành chuẩn & Đổi `HYSTERESIS` ↔ `PID` | Kéo nhiệt từ `29°C` xuống `15°C`, nhận lệnh đổi thuật toán từ Web, sinh QR URL hợp lệ. |
| `SCEN_02` | Mở nắp thùng quên đóng (`> 35s`) | Sau `3s` sang `DOOR_OPEN_HOLD` tắt tạo ẩm; sau `10s` bắn `DOOR_OPEN_TOO_LONG`; sau `30s` hạ/cắt `RPWM`; đóng nắp hồi phục `NORMAL_CONTROL`. |
| `SCEN_03` | Rút điện lưới `12V` chuyển sang UPS | Chuyển sang `UPS_BATTERY_MODE`, bắn `EVENT: POWER_LOSS`, `RPWM = 0`, `HUM = 0`, chu kỳ gửi MQTT tự giãn từ `2s` lên `10s`. |
| `SCEN_04` | Đứt dây / Lỗi I2C cảm biến `SHT30` | Sau `3` chu kỳ lỗi liên tiếp: vào `FAULT_FAILSAFE`, `alarm_code = ERR_SHT30_LOST`, `t_box = -999.00`, khóa toàn bộ tải. |
| `SCEN_05` | Đứt dây đầu dò mặt nóng `DS18B20` | Sau `3` chu kỳ trả `-127.00°C`: vào `FAULT_FAILSAFE`, `alarm_code = ERR_DS18B20_LOST`, khóa cứng sò Peltier. |
| `SCEN_06` | Kẹt quạt tản nhiệt gây quá nhiệt mặt nóng | $T_{\text{hot}}$ vượt `65.0°C` → khóa cứng `FAULT_FAILSAFE` (`ERR_HOT_OVERHEAT`); chỉ cho chạy lại sau khi $T_{\text{hot}}$ nguội xuống `<= 50.0°C`. |
| `SCEN_07` | Mất mạng Wi-Fi 5 phút + Mở nắp lúc Offline | Simulator ngắt kết nối Broker, tiếp tục ghi `seq` + `SHA-256` vào file `.jsonl` cục bộ (bao gồm cả `EVENT: DOOR_OPEN`). Khi kết nối lại, bắn `/sync` theo lô `10` bản ghi cho tới khi nhận đủ `/sync_ack`. |
| `SCEN_08` | Tấn công sửa dữ liệu Database (Tamper Test) | Chạy neo ít nhất 2 lô lên Smart Contract → gọi API `/debug/tamper` sửa 1 dòng nhiệt độ → bấm `/verify` trên Web báo **ĐỎ (`TAMPERED`)** đúng số `seq` bị sửa. |

---

## 2. Quy trình 6 Testcase Đo đạc Thực tế Đưa vào Báo cáo Đồ án 1

Khi phần cứng thật hoàn thành ở Giai đoạn 4 (`18/01 – 08/02/2027`), **Vai trò 5 (QA & Báo cáo)** chủ trì phối hợp cùng cả nhóm thực hiện đúng 6 bài đo sau để lấy bảng biểu & đồ thị thật:

### Testcase 1: Hiệu chuẩn & Đối chiếu sai số Cảm biến `SHT30`
- **Cách đo:** Đặt đầu dò nhiệt ẩm kế chuẩn thương mại (VD: Testo / HTC-2 / Xiaomi Mijia đã kiểm tra) sát cạnh `SHT30` ở giữa buồng lạnh. Đo tại **5 điểm trạng thái ổn định** (nhiệt độ phòng ~`29°C`, `24°C`, `20°C`, `16°C`, `12°C`), mỗi điểm chờ ổn định `3 phút`, lấy trung bình `10` mẫu.
- **Sản phẩm đưa vào báo cáo:** Bảng đối chiếu $T_{\text{chuẩn}}, T_{\text{SHT30}}, |\Delta T|$ và $RH_{\text{chuẩn}}, RH_{\text{SHT30}}, |\Delta RH|$. Yêu cầu đạt: sai số nhiệt trung bình **`<= ±0.5°C`**, sai số ẩm trung bình **`<= ±3.5% RH`**.

### Testcase 2: So sánh Đáp ứng Quá độ & Xác lập giữa `HYSTERESIS` và `PID-PWM`
- **Cách đo:** Mở nắp thùng cho hồi về cùng nhiệt độ ban đầu (VD: `28.0°C`), đặt cùng ngưỡng $T_{\text{set}} = 16.0^\circ\text{C}$, $RH_{\text{set}} = 65.0\%$.
  - Lần 1: Chạy chế độ `HYSTERESIS` (`±0.5°C`) liên tục `35 phút`, xuất file `exp_hysteresis.csv`.
  - Lần 2: Chờ thùng hồi về đúng `28.0°C`, chạy chế độ `PID` liên tục `35 phút`, xuất file `exp_pid.csv`.
- **Sản phẩm đưa vào báo cáo:** Đồ thị chồng hoặc đặt cạnh nhau cùng thang thời gian, kèm bảng chỉ tiêu chất lượng:
  - Thời gian quá độ / xác lập ($t_s$ vào dải $\pm 0.5^\circ\text{C}$).
  - Độ vọt lố dưới ngưỡng đặt ($\text{Overshoot }^\circ\text{C}$).
  - Biên độ dao động đỉnh-đỉnh ở trạng thái xác lập ($\Delta T_{pp}$: kỳ vọng `PID` nhỏ hơn rõ rệt so với `HYSTERESIS`, đạt `<= ±0.3°C`).

### Testcase 3: Đồng bộ Điều khiển 2 Chiều (Nút nhấn tại chỗ ↔ Web Dashboard)
- **Cách đo:** (a) Bấm 4 nút nhấn trên thùng đổi $T_{\text{set}}$ từ `16.0°C` sang `14.0°C` → quay video/chụp màn hình Web tự nhảy `14.0°C` và ghi nhận `cmd_src = LOCAL_BTN`; (b) Từ điện thoại/PC đổi chế độ sang `HYSTERESIS` và $T_{\text{set}} = 18.0°C$ → màn hình TFT trên thùng đổi ngay trong `< 2 giây`.

### Testcase 4: Kiểm chứng An toàn Điện, Bảo vệ Sự cố & Nguồn UPS `IP5306`
- **Cách đo:**
  1. Đang chạy lạnh bình thường → rút giắc `SHT30`: đo thời gian từ lúc rút tới lúc `PELTIER_EN` về `0V` (`<= 3 chu kỳ = 3s`), còi kêu báo lỗi, Web hiện `ERR_SHT30_LOST`.
  2. Áp mỏ hàn/máy sấy nhẹ làm đầu dò `DS18B20` vượt `65.0°C` → sò ngắt tức thời (`ERR_HOT_OVERHEAT`), chỉ chạy lại khi nguội `<= 50.0°C`.
  3. Rút phích cắm nguồn tổ ong `12V`: sò & tạo ẩm tắt ngay, màn hình TFT vẫn sáng (giảm độ sáng), còi báo mất điện và Web Dashboard nhận được cảnh báo `POWER_LOSS_12V` qua Wi-Fi/4G.

### Testcase 5: Chịu lỗi Mất mạng & Đồng bộ bù Offline (`LittleFS Store-and-Forward`)
- **Cách đo:** Ghi lại số `seq` hiện tại trên Web (VD: `seq = 200`) → Tắt Hotspot Wi-Fi trong `5 phút` → Trong lúc mất mạng, mở nắp thùng `15 giây` rồi đóng lại → Bật lại Hotspot Wi-Fi.
- **Tiêu chí đạt:** Sau `< 30 giây` kể từ khi có Wi-Fi lại, Database nhận đủ không thiếu một số `seq` nào từ `201` trở đi, bao gồm cả sự kiện `DOOR_OPEN` và `DOOR_CLOSE` xảy ra trong lúc mất mạng, toàn bộ `hash` hợp lệ.

### Testcase 6: Quét QR Bàn giao GPS & Phát hiện Gian lận bằng Blockchain Testnet
- **Cách đo:** Dùng điện thoại quét mã QR trên màn hình TFT → bấm Check-in GPS → Mở trang Truy xuất bấm **`Xác thực Blockchain`** (chụp ảnh kết quả **HỢP LỆ — XANH** kèm giao dịch trên Sepolia/Amoy Explorer) → Bấm giả lập sửa 1 dòng nhiệt độ trong Database → Bấm lại **`Xác thực Blockchain`** (chụp ảnh hệ thống báo **PHÁT HIỆN SỬA ĐỔI DỮ LIỆU TẠI SEQ #... — ĐỎ**).

---

## 3. Ma trận Tổng hợp KPI 5 Thành viên theo Mốc Thời gian (Dùng để Họp nhóm hàng tuần)

| Mã KPI | Phụ trách | Đầu ra kiểm tra ( nghiệm thu Có / Không, chạy được thật ) | Mốc chốt bắt buộc |
| :---: | :--- | :--- | :---: |
| `KPI-M1` | **Vai trò 1 (Cơ khí)** | Hoàn thành vỏ thùng PU `6–8L`, khoét lỗ & lắp kín cụm sò `TEC1-12706` + 2 tản nhiệt + 2 quạt + công tắc từ `MC-38`, bàn giao kích thước hộp gá mạch cho Vai trò 2. | `04/01/2027` |
| `KPI-M2` | **Vai trò 1 (Cơ khí)** | Chống thấm/hứng nước ngưng buồng lạnh, cố định ống dẫn ẩm & vị trí `SHT30`, hoàn thiện thẩm mỹ bên ngoài thùng để quay video demo. | `22/01/2027` |
| `KPI-E1` | **Vai trò 2 (Điện/PCB)** | Hoàn thành sơ đồ nguyên lý + Layout PCB Carrier Board 2 lớp đúng 100% chân [HUMAN-SPEC-01](./01_HARDWARE_CONTROL_SPEC.md) và **xuất Gerber đặt nhà máy in mạch** (kịp trước đợt kẹt ship Tết). | **`05/01/2027`** *(Cứng)* |
| `KPI-E2` | **Vai trò 2 (Điện/PCB)** | Hàn hoàn chỉnh bo PCB Carrier Board, đo thông mạch/áp `12V` & `5.0V`, test chịu tải `6A` & chuyển mạch UPS `IP5306` bàn giao cho Vai trò 3. | `18/01/2027` |
| `KPI-F1` | **Vai trò 3 (Nhúng)** | Xong module Hash Chain C++ khớp Test Vector [HUMAN-SPEC-02](./02_MQTT_HASH_SPEC.md) + chạy thông vòng kín `HYSTERESIS`/`PID` + màn hình TFT QR trên mạch thử. | `08/01/2027` |
| `KPI-F2` | **Vai trò 3 (Nhúng)** | Ghép hoàn chỉnh Firmware tổng lên bo PCB chính: đầy đủ 5 trạng thái Fail-Safe, 4 nút nhấn `NVS`, lưu Offline `LittleFS` & đồng bộ bù `/sync` không treo. | `22/01/2027` |
| `KPI-B1` | **Vai trò 4 (Backend/BC)** | Hoàn thành script `ColdBox Simulator` (đủ 8 kịch bản lỗi) + MQTT Broker + Backend Ingest/REST/WS API để mở khóa cho Frontend ghép nối. | `05/01/2027` |
| `KPI-B2` | **Vai trò 4 (Backend/BC)** | Deploy Smart Contract `ColdChainAnchor.sol` lên Testnet, chạy tự động neo lô Hash, hoàn thiện API `/verify`, `/export.csv` và `/debug/tamper`. | `17/01/2027` |
| `KPI-W1` | **Vai trò 5 (Web/QA)** | Hoàn thành Web Dashboard 2 chiều (biểu đồ realtime, đổi ngưỡng/chế độ, tải CSV) và trang Mobile QR Check-in GPS chạy trên HTTPS. | `15/01/2027` |
| `KPI-W2` | **Vai trò 5 (Web/QA)** | Hoàn thành trang Truy xuất & Verify Blockchain; chủ trì đo đủ **6 Testcase thực nghiệm**, xuất bảng biểu/đồ thị hoàn thiện quyển Báo cáo & Slide bảo vệ. | Đo xong: `06/02/2027`<br/>Báo cáo: `18/02/2027` |
