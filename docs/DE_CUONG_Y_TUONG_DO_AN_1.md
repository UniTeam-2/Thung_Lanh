# ĐỀ CƯƠNG Ý TƯỞNG & KIẾN TRÚC TRIỂN KHAI ĐỒ ÁN 1

**Tên đề tài:** Thiết kế mô hình thùng lạnh giám sát và ổn định nhiệt độ, độ ẩm ứng dụng công nghệ IoT.  
**Nhóm thực hiện:** Nhóm 32 (5 thành viên) — Ngành Kỹ thuật điều khiển và Tự động hóa (Chuyên ngành Điện công nghiệp).  
**Thời gian thực hiện:** 23/11/2026 – 20/02/2027 *(Lưu ý: Tết Nguyên Đán 2027 rơi vào đầu tháng 2/2027 — cần hoàn thiện phần cứng & đặt PCB trước đầu tháng 1/2027)*.

---

## 1. Chiến lược triển khai 2 lớp

Để đảm bảo vừa đạt điểm tuyệt đối phần chuyên môn Điện công nghiệp – Tự động hóa, vừa tận dụng tốt nhân lực phần mềm của nhóm 5 người, đề tài được chia thành **2 lớp rõ ràng**:

* **Lớp 1 — Cốt lõi bắt buộc (70% ưu tiên):** Hoàn thiện 100% yêu cầu trong phiếu giao đề tài: thùng cách nhiệt tốt, làm lạnh bằng sò Peltier ổn định, tạo ẩm, mạch công suất an toàn, đồng bộ IoT 2 chiều, bảo vệ sự cố, đo đối chiếu nhiệt ẩm kế chuẩn và vẽ đồ thị đáp ứng.
* **Lớp 2 — Sáng tạo thực tiễn (30% đột phá):** Nâng cấp mô hình thành nguyên mẫu **Chuỗi cung ứng lạnh thông minh & minh bạch (Smart Cold Chain Logistics PoC)** hướng tới bảo quản vắc-xin, mẫu máu, sinh phẩm y tế (tiền đề cho bài toán minh bạch hóa vận chuyển mô/tạng).

---

## 2. Kiến trúc hệ thống tổng thể

```mermaid
flowchart LR
    subgraph BOX["Thùng lạnh thông minh (ESP32-S3 N16R8)"]
        S["Cảm biến: SHT3x + DS18B20 mặt nóng + Công tắc từ mở nắp"] --> MCU["ESP32-S3: Hysteresis / PID-PWM + Hash Chain SHA-256"]
        MCU --> ACT["Mạch MOSFET + Opto: Sò Peltier + Tạo ẩm + Còi báo"]
        MCU --> TFT["Màn hình TFT màu: Thông số + Mã QR"]
        MCU --> FS["Flash 16MB (LittleFS): Lưu log offline khi mất mạng"]
    end

    subgraph CLOUD["Backend & Blockchain"]
        MQTT["MQTT / API Server"] --> DB["Database lịch sử & xuất báo cáo"]
        MQTT --> BC["Blockchain Testnet: Lưu Hash + Timestamp bất biến"]
    end

    subgraph USER["Người dùng (Điện thoại / PC)"]
        SHIP["Người vận chuyển: Quét QR -> Gửi GPS điện thoại + Bàn giao"]
        END["Người nhận / Hội đồng: Quét QR -> Xem hành trình + Verify Blockchain"]
        ADMIN["Dashboard IoT: Cài ngưỡng 2 chiều + Chọn PID/Hysteresis"]
    end

    MCU <-->|"Wi-Fi / 4G Hotspot"| MQTT
    TFT -.->|"Quét QR"| SHIP
    TFT -.->|"Quét QR"| END
    SHIP --> MQTT
    END --> DB
    END --> BC
    ADMIN <--> MQTT
```

---

## 3. Ý tưởng chắt lọc về Phần cứng & Nhiệt học

### 3.1. Vi điều khiển trung tâm: `ESP32-S3 N16R8`
* **Lý do chọn:** 16MB Flash + **8MB OPI PSRAM** giúp chạy mượt đồng thời Wi-Fi/TLS + màn hình TFT màu (LVGL/QR) không bị tràn RAM; có tăng tốc phần cứng SHA-256 cho Hash Chain; dùng trực tiếp 8–10MB Flash (`LittleFS`) làm bộ nhớ offline mà **không cần lắp module thẻ SD**.
* **Lưu ý kỹ thuật bắt buộc:**
  * **Tuyệt đối không dùng GPIO 35, 36, 37** (bị chiếm nội bộ bởi Octal PSRAM).
  * Tránh dùng chân Strapping (`GPIO 0, 3, 45, 46`) và chân Native USB (`GPIO 19, 20`).
  * Khi nạp code (Arduino IDE / PlatformIO), chọn đúng `Flash Size: 16MB` và **`PSRAM: OPI PSRAM`**.
  * Nên mua **2 bo** (1 bo cho nhóm phần cứng test tải, 1 bo cho nhóm nhúng/phần mềm phát triển song song và dự phòng).

### 3.2. Cảm biến & Cơ cấu chấp hành
* **Cảm biến buồng lạnh:** Dùng **SHT30/SHT31** (chuẩn I2C, chính xác cao, tránh dùng DHT11). Lắp ở vùng khí tuần hoàn, tránh luồng phun sương trực tiếp từ bộ tạo ẩm.
* **Cảm biến an toàn mặt nóng:** Gắn thêm **DS18B20** (hoặc NTC) lên khối nhôm tản nhiệt mặt nóng sò Peltier để tự động ngắt tải khi quạt hỏng hoặc quá nhiệt.
* **Cảm biến chống can thiệp:** 1 **công tắc từ (Reed Switch / Hall Sensor)** gắn nắp thùng để ghi nhận mọi sự kiện mở nắp trái phép vào lịch sử.
* **Màn hình hiển thị:** **TFT màu (ST7789 / ILI9341 2.4"–2.8")** hiển thị nhiệt độ, độ ẩm, ngưỡng đặt, trạng thái an toàn và **mã QR**.
* **Mạch công suất:** Dùng **MOSFET kênh N công suất + Opto cách ly** thay cho Relay cơ (tránh hồ quang, dính tiếp điểm, nhiễu reset ESP32 và hỗ trợ điều khiển **PWM/PID**). Cấp nguồn tổ ong **12V – 10A/15A**, có cầu chì bảo vệ và đi mass tách biệt giữa mạch động lực và mạch điều khiển.

### 3.3. Nhiệt học & Thùng chứa
* Chọn dung tích thùng vừa phải (**5–12 lít**), cách nhiệt dày (xốp/PU foam kín khí) để hạ nhiệt nhanh và thấy rõ đồ thị đáp ứng.
* **Tản nhiệt mặt nóng sò Peltier** phải đủ lớn (khối nhôm tản nhiệt CPU + quạt gió mạnh + keo tản nhiệt tốt) kèm quạt nhỏ tuần hoàn khí ở mặt lạnh.
* Lưu ý hiện tượng **tương tác chéo nhiệt – ẩm**: khi làm lạnh sâu, độ ẩm tương đối (RH%) tự tăng và dễ đọng sương; cần chọn dải thử nghiệm hợp lý và giải thích rõ trong báo cáo.

### 3.4. Chiến lược in mạch PCB (An toàn – Đẹp – Rẻ)
1. **Bước 1 (Test trước):** Chạy thông toàn bộ hệ thống trên breadboard / đế mở rộng ESP32-S3 để chốt 100% sơ đồ chân và test ổn định tải 5–6A.
2. **Bước 2 (Đặt in PCB 2 lớp dạng Carrier Board — Bo mẹ cắm module):**
   * Đặt trước đầu tháng 1/2027 (né đợt nghỉ Tết).
   * Cắm bo ESP32-S3 DevKit bằng Female Header (hỏng thay ngay), tích hợp sẵn trên PCB: 2 kênh driver MOSFET + Opto, cầu chì, tụ lọc nguồn, Domino đấu dây 12V và jack XH2.54 cho cảm biến/màn hình.
   * Đường mạch nguồn 12V công suất vẽ bản to (≥ 4–5 mm) hoặc bỏ lớp phủ xanh để đắp thêm thiếc chịu dòng lớn.

---

## 4. 4 Tính năng sáng tạo "ăn điểm" về Phần mềm & Hệ thống

1. **Điều khiển 2 chế độ (Hysteresis & PID-PWM):**
   * Đáp ứng chuẩn yêu cầu **ON/OFF có vùng trễ (Hysteresis)**, đồng thời cho phép chuyển sang **PID điều khiển PWM** ngay trên Web Dashboard.
   * Web hỗ trợ **xuất file CSV & biểu đồ đáp ứng** (thời gian xác lập, độ vọt lố, sai số xác lập) để so sánh 2 thuật toán và đưa thẳng vào báo cáo.
2. **Màn hình màu + Mã QR + Định vị GPS từ điện thoại (Không cần module GPS):**
   * Nhân viên vận chuyển quét mã QR trên thùng → mở Web App trên điện thoại → bấm **Xác nhận bàn giao (Check-in)** → trình duyệt tự lấy **tọa độ GPS thực tế** gửi về hệ thống và đồng bộ xuống thùng.
   * Có thể kết hợp thêm **Wi-Fi Positioning** (quét MAC Wi-Fi xung quanh) để ước lượng vị trí khi ở trong khu vực đô thị/bệnh viện.
3. **Chuỗi lạnh minh bạch chống sửa dữ liệu (Local Hash Chain + Blockchain Anchor):**
   * **Tầng thiết bị:** Mọi bản ghi (nhiệt độ, độ ẩm, vị trí bàn giao, sự kiện mở nắp) được nối chuỗi bằng mã băm `SHA-256` (Hash Chain) ngay trên ESP32-S3.
   * **Tầng mạng:** Định kỳ neo mã băm tổng (Hash/Merkle Root) lên **Blockchain Testnet** (Polygon Amoy / Sepolia).
   * **Kịch bản demo ấn tượng:** Giảng viên quét QR trên thùng bằng điện thoại → xem hành trình + biểu đồ nhiệt độ → bấm **"Xác thực Blockchain"** (báo hợp lệ). Có thể làm thêm nút giả lập sửa 1 dòng dữ liệu trong DB để chứng minh hệ thống phát hiện can thiệp ngay lập tức.
4. **Cơ chế Offline Store-and-Forward:**
   * Khi mất Wi-Fi/4G trên đường vận chuyển, ESP32-S3 tự lưu dữ liệu + chuỗi hash vào `LittleFS` (Flash 16MB); khi có mạng lại tự động đồng bộ bù mà không mất điểm dữ liệu nào.

---

## 5. Phân công vai trò cho nhóm 5 thành viên

> **Nguyên tắc chạy song song:** Ngay tuần đầu, cả nhóm chốt chung **đặc tả gói tin JSON/MQTT**. Nhóm phần mềm dùng script giả lập ESP32 để phát triển Web, QR và Blockchain song song trong khi nhóm phần cứng thi công thùng và mạch.

| Thành viên / Vai trò | Phạm vi phụ trách | Đầu ra chính |
| :--- | :--- | :--- |
| **1. Cơ khí & Nhiệt** | Thiết kế vỏ thùng cách nhiệt, lắp sò Peltier, tản nhiệt, quạt tuần hoàn, bộ tạo ẩm, công tắc từ mở nắp. | Mô hình thùng lạnh kín nhiệt, hạ nhiệt tốt. |
| **2. Điện & PCB** | Thiết kế nguồn 12V, mạch MOSFET + Opto, bảo vệ, vẽ sơ đồ nguyên lý, bảng I/O, vẽ và đặt in PCB 2 lớp. | Bo mạch Carrier Board ổn định, chống nhiễu tốt. |
| **3. Lập trình Nhúng (ESP32-S3)** | Đọc SHT3x/DS18B20/mở nắp, thuật toán Hysteresis & PID-PWM, màn hình TFT + QR, `LittleFS` offline & Hash Chain, MQTT. | Firmware ESP32-S3 chạy bền bỉ, có Watchdog. |
| **4. Backend & Blockchain** | Broker/API Server, lưu Database, Smart Contract neo Hash lên Blockchain Testnet, API xuất dữ liệu đồ thị. | Hệ thống Backend + Verify Blockchain hoạt động thật. |
| **5. Frontend Web + QA & Báo cáo** | Web Dashboard 2 chiều, trang QR Check-in (GPS điện thoại), trang truy xuất hành trình, chạy Testcase đo đạc & biên tập báo cáo. | Giao diện chuyên nghiệp + Báo cáo & bộ số liệu kiểm chuẩn. |

---

## 6. Bộ Testcase & Kịch bản nghiệm thu cần có trong báo cáo

1. **Hiệu chuẩn cảm biến:** Bảng đối chiếu SHT3x với nhiệt ẩm kế chuẩn ở nhiều mức nhiệt độ/độ ẩm khác nhau (tính sai số tuyệt đối & tương đối).
2. **Đáp ứng điều khiển:** Đồ thị nhiệt độ – độ ẩm theo thời gian khi kéo từ nhiệt độ phòng xuống ngưỡng đặt; so sánh **Hysteresis vs PID-PWM** (thời gian xác lập, độ vọt lố, biên độ dao động).
3. **Thay đổi ngưỡng đặt 2 chiều:** Chỉnh ngưỡng từ nút nhấn tại chỗ kiểm tra Web cập nhật; chỉnh từ Web kiểm tra màn hình thùng cập nhật và cơ cấu chấp hành bám theo.
4. **An toàn & Bảo vệ sự cố:**
   * Rút dây cảm biến SHT3x → phát cảnh báo + tự ngắt sò Peltier và bộ tạo ẩm.
   * Giả lập quá nhiệt mặt nóng (DS18B20 vượt ngưỡng) → tự ngắt sò Peltier bảo vệ.
5. **Chịu lỗi mạng (Offline):** Ngắt Wi-Fi 10–15 phút, mở nắp thùng trong lúc mất mạng → cấp mạng lại kiểm tra log & sự kiện mở nắp có đồng bộ bù đủ không.
6. **Toàn vẹn dữ liệu (Blockchain):** Quét QR xác thực hợp lệ → giả lập chỉnh sửa 1 giá trị nhiệt độ trong Database → chạy lại xác thực để chứng minh hệ thống phát hiện gian lận.

---

## 7. Hạn chế thực tế & Hướng phát triển (Chuẩn bị cho phần phản biện)

* **Hạn chế của mô hình PoC Đồ án 1:**
  * Sò Peltier hiệu suất thấp, ăn dòng lớn; chưa có bộ pin dự phòng chạy độc lập nhiều giờ và tiêu chuẩn vô trùng y tế.
  * Định vị và truyền dữ liệu đang phụ thuộc Wi-Fi/điện thoại (bản thương mại cần module 4G/NB-IoT + GPS độc lập và chip bảo mật phần cứng Secure Element như `ATECC608A`).
* **Định hướng mở rộng sang Đồ án 2:**
  * Nâng cấp sang hệ thống công nghiệp chuẩn **PLC + IIoT Gateway (OPC-UA/Modbus) + AI Agent (Tối ưu vận hành & Phòng thủ an ninh mạng OT)** kết hợp liên ngành CNTT (kịch bản Red Team tấn công giao thức công nghiệp vs Blue Team AI Agent bảo vệ & chuyển PLC về chế độ Fail-Safe).
