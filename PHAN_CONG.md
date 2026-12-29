# BẢNG PHÂN CÔNG NHIỆM VỤ — ĐỒ ÁN 1 (NHÓM 32)

**Đề tài:** Thiết kế mô hình thùng lạnh giám sát và ổn định nhiệt độ, độ ẩm ứng dụng công nghệ IoT.  
**Thời gian thực hiện:** 23/11/2026 – 20/02/2027 *(Lưu ý: Tết Nguyên Đán 2027 rơi vào đầu tháng 02/2027)*.

---

## 1. Danh sách thành viên, vai trò & nhánh Git

| STT | Họ và tên | Chức vụ | MSSV | Vai trò phụ trách | Nhánh Git (`branch`) |
| :-: | :--- | :--- | :---: | :--- | :---: |
| 1 | **Trương Tấn Duy** | Nhóm trưởng | `068206007957` | **`[2]` Điện tử, Mạch công suất & PCB** | `hardware` |
| 2 | **Võ Thanh Thư** | Nhóm phó | `068306004050` | **`[5]` Frontend Web/Mobile + QA & Báo cáo** | `frontend` |
| 3 | **Trần Trọng Nhân** | Thành viên | `083205009409` | **`[4]` Backend, Blockchain & Dữ liệu** | `backend` |
| 4 | **Cao Minh Thiện** | Thành viên | `056205006141` | **`[1]` Cơ khí & Nhiệt – Động lực** | `mechanical` |
| 5 | **Lê Quý Thiện** | Thành viên | `072206010230` | **`[3]` Lập trình Nhúng (`ESP32-S3 N16R8`)** | `firmware` |

---

## 2. Phân công chi tiết 5 vai trò

| Vai trò                                   | Số lượng | Nhiệm vụ chính                                                                                                                                                                                                                         | Đầu ra chịu trách nhiệm                                               |
| :---------------------------------------- | :------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| **1. Cơ khí & Nhiệt – Động lực**          | 1 người  | Thiết kế thùng cách nhiệt (5–12L), bố trí sò Peltier + tản nhiệt mặt nóng/lạnh, quạt tuần hoàn, bộ tạo ẩm, công tắc từ báo mở nắp.                                                                                                     | Mô hình vật lý kín nhiệt, hạ nhiệt tốt, gọn đẹp.                      |
| **2. Điện tử & Mạch công suất**           | 1 người  | Thiết kế nguồn 12V, mạch driver MOSFET (cho sò & tạo ẩm), bảo vệ quá dòng/quá nhiệt, vẽ sơ đồ nguyên lý, bảng phân công chân I/O, đi dây gọn chống nhiễu, vẽ và đặt in PCB 2 lớp (Carrier Board).                                      | Mạch công suất ổn định, an toàn, PCB hoàn chỉnh, sơ đồ đấu nối chuẩn. |
| **3. Lập trình Nhúng (ESP32-S3)**         | 1 người  | Đọc cảm biến (`SHT3x` + `DS18B20` mặt nóng + cảm biến mở nắp), thuật toán điều khiển (Hysteresis & PID/PWM), hiển thị màn hình TFT màu + mã QR, lưu Hash Chain (`SHA-256`) khi mất mạng (`LittleFS` offline buffer) và giao tiếp MQTT. | Firmware ESP32-S3 ổn định, chạy độc lập kể cả khi rớt Wi-Fi.          |
| **4. Backend, Blockchain & Dữ liệu**      | 1 người  | Xây dựng Broker/Backend nhận dữ liệu từ ESP32, lưu lịch sử, cơ chế neo mã băm (Hash Anchoring) lên Blockchain Testnet (VD: Polygon Amoy / Sepolia), xử lý API định vị & xuất file CSV/đồ thị cho báo cáo.                              | API/Server + Smart Contract xác thực tính toàn vẹn dữ liệu.           |
| **5. Frontend Web/Mobile + QA & Báo cáo** | 1 người  | Làm Web App (responsive cho điện thoại): Dashboard điều khiển 2 chiều, trang quét QR bàn giao (lấy GPS điện thoại), trang truy xuất hành trình minh bạch, tổng hợp đo đạc đối chiếu nhiệt ẩm kế chuẩn & biên tập báo cáo.              | Giao diện chuyên nghiệp + báo cáo hoàn chỉnh & kịch bản demo.         |

---

## 3. Cơ chế phối hợp chạy song song (Không chờ nhau)

* **Điểm chốt chung tuần 1 (Cả nhóm):**
  * Vai trò **2 + 3** chốt **Bảng phân công chân GPIO ESP32-S3 N16R8** (tránh `GPIO 35, 36, 37` của OPI PSRAM và chân Strapping `0, 3, 45, 46`).
  * Vai trò **3 + 4 + 5** chốt **Đặc tả gói tin JSON/MQTT** để nhóm phần mềm dùng script giả lập ESP32 code Web, QR và Blockchain ngay lập tức mà không cần đợi xong phần cứng.
* **Bàn giao giữa các vai trò:**
  * `Vai trò 1` → `Vai trò 2`: Kích thước khoang chứa mạch, vị trí đi dây cảm biến/sò/quạt/công tắc từ.
  * `Vai trò 2` → `Vai trò 3`: Bo mạch test (giai đoạn 1) và bo PCB Carrier Board hoàn chỉnh (giai đoạn 2).
  * `Vai trò 3 + 4` → `Vai trò 5`: Dữ liệu đo thực tế, file CSV log nhiệt – ẩm và kịch bản test lỗi (mất cảm biến, quá nhiệt, offline, sửa dữ liệu Blockchain) để kiểm chuẩn và đưa vào báo cáo.

---

## 4. Mốc kiểm soát tiến độ (Né Tết Nguyên Đán 2027)

| Giai đoạn                           | Mốc thời gian dự kiến   | Mục tiêu bắt buộc đạt được                                                                                                            |
| :---------------------------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| **GĐ 1: Khởi động & Chốt thiết kế** | 23/11 – 06/12/2026      | Mua đủ linh kiện; chốt sơ đồ chân ESP32-S3 & JSON/MQTT; dựng khung thùng cách nhiệt; chạy giả lập MQTT–Web.                           |
| **GĐ 2: Prototype chạy thử**        | 07/12 – 27/12/2026      | Chạy thông mạch rời (sò Peltier + MOSFET + SHT3x + TFT màu); hoàn thiện firmware Hysteresis + kết nối Dashboard 2 chiều.              |
| **GĐ 3: Chốt PCB & Nâng cao**       | 28/12/2026 – 17/01/2027 | **Đặt in PCB trước 05/01/2027** (né kẹt ship trước Tết); hoàn thiện PID-PWM, Offline Hash Chain, QR Check-in GPS & Blockchain Anchor. |
| **GĐ 4: Ráp hoàn chỉnh & Đo đạc**   | 18/01 – 08/02/2027      | Ráp PCB vào thùng; chạy đủ 6 Testcase nghiệm thu; đối chiếu nhiệt ẩm kế chuẩn & xuất đồ thị đáp ứng.                                  |
| **GĐ 5: Hoàn thiện báo cáo & Demo** | 09/02 – 20/02/2027      | Hoàn chỉnh báo cáo, slide, tập demo quét QR trực tiếp & luyện hỏi đáp phản biện.                                                      |
