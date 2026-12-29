# NOTICE — CÁC LƯU Ý QUAN TRỌNG & HẠNG MỤC CHỜ CHỐT ĐỒNG BỘ VÀO `SPECS`

- **Ngày ban hành:** `29/12/2026`
- **Người điều phối & phê duyệt:** **Trương Tấn Duy** *(Nhóm trưởng — Vai trò 2)*
- **Đối tượng bắt buộc đọc:** Toàn bộ **5 thành viên Nhóm 32** trước khi vẽ PCB, viết Firmware, Backend hoặc Frontend.

> [!IMPORTANT]
> Tài liệu [**`docs/NGUYEN_LY_HOAT_DONG.md`**](../docs/NGUYEN_LY_HOAT_DONG.md) (cập nhật ngày `29/12/2026`) đã bổ sung một số cải tiến vận hành thực tế so với bộ [**`docs/SPECS/`**](../docs/SPECS/00_SYSTEM_SPEC.md) (`v1.1.0`, ngày `26/12/2026`) và bộ giả lập [**`app_web/simulator/`**](../app_web/simulator/README.md).
>
> Các điểm dưới đây **đang trong giai đoạn các thành viên đọc phản hồi và chờ Nhóm trưởng chốt chính thức lên `00_SYSTEM_SPEC.md v1.2.0`**. Trong lúc bắt đầu code nền tảng hôm nay, các thành viên **cần viết code mở (dễ cấu hình, không hardcode cứng)** ở đúng 4 vị trí sau:

---

## 1. Chế độ Tắt ẩm `rh_set = OFF (0.00)` cho Vắc-xin / Mẫu Y tế

- **Hiện trạng lệch giữa 2 tài liệu:**
  - Trong `docs/SPECS/` và `app_web/simulator/`: Đang chặn biên cứng `rh_set ∈ [40.0, 80.0]%` (Backend `POST /api/v1/boxes/:boxId/cmd` hiện yêu cầu trả lỗi `400` nếu `rh_set < 40.0`).
  - Trong `docs/NGUYEN_LY_HOAT_DONG.md` (Mục `1.4`): Yêu cầu bổ sung nấc **`rh_set = 0.00` (`OFF`)** cho nhóm Vắc-xin / Túi máu / Mẫu xét nghiệm kín (khóa cứng `PIN_HUMIDIFIER = LOW` và tắt cảnh báo `HUM_OUT_OF_RANGE`, nhưng vẫn giữ kiểu số thực `0.00` để **không làm thay đổi cấu trúc 19 trường chuỗi băm `SHA-256`**).
- **Hướng dẫn tạm thời khi code ngay hôm nay:**
  - **Vai trò 3 (Lê Quý Thiện — Firmware), Vai trò 4 (Trần Trọng Nhân — Backend), Vai trò 5 (Võ Thanh Thư — Frontend):** Viết hàm kiểm tra hợp lệ `isValidRhSet(rh)` dưới dạng hằng số cấu hình riêng, sẵn sàng chấp nhận **`rh_set === 0` (Tắt ẩm) HOẶC `40.0 <= rh_set <= 80.0`** ngay khi nhóm thống nhất chốt.

---

## 2. Chân GPIO Điều khiển Độc lập 2 Quạt (Quạt nóng `90mm` & Quạt lạnh `40mm`)

- **Hiện trạng lệch giữa 2 tài liệu:**
  - Trong `docs/SPECS/` (`01_FIRMWARE_CONTEXT.md`, `01_HARDWARE_CONTROL_SPEC.md`) và `firmware/modules/README.md`: Mới cấp **1 chân `GPIO 2` (`PIN_FAN_CTRL`)** dự phòng cho quạt lạnh `40mm`, còn quạt nóng `90mm` đang vẽ đấu thẳng nguồn `12V`.
  - Trong `docs/NGUYEN_LY_HOAT_DONG.md` (Mục `1.3` & Yêu cầu `#1.3`): Đề xuất điều khiển độc lập driver 2 quạt để:
    1. Chưa bật quạt ở pha đầu khi chưa bỏ đá gel.
    2. Ở bước **"Chuẩn bị Xuất kho" (`Safe-Undock`)**: ngắt sò (`RPWM = 0`), **TẮT quạt tuần hoàn mặt lạnh `40mm`** (chống thổi nhiệt ngược vào buồng), đồng thời **BẬT 100% quạt mặt nóng `90mm`** thổi nguội đế nhôm xuống `<= 40.0°C` (hoặc timeout `45–60s`).
- **Hướng dẫn bắt buộc trước hạn đặt PCB (`05/01/2027`):**
  - **Vai trò 2 (Trương Tấn Duy — PCB) + Vai trò 3 (Lê Quý Thiện — Firmware):** Thống nhất chốt phương án chân quạt trước khi xuất Gerber:
    - *Phương án A (Đơn giản, chỉ tốn `GPIO 2`):* Quạt lạnh `40mm` điều khiển qua `GPIO 2` (`PC817 + IRLZ44N`); quạt nóng `90mm` chạy trực tiếp theo nguồn `12V` (vẫn đáp ứng 100% bước *Safe-Undock*: tắt sò + tắt quạt lạnh `40mm`, quạt nóng `90mm` vẫn quay thổi nguội đế nhôm cho tới khi rút giắc `XT60`).
    - *Phương án B (Điều khiển rời cả 2 quạt):* Cấp thêm 1 chân GPIO an toàn còn trống trên `ESP32-S3 N16R8` (tránh tuyệt đối `35, 36, 37`, `0, 3, 45, 46`, `19, 20`, `43, 44` và kiểm tra jumper LED RGB `38/48` trên bo thực tế) cho driver quạt nóng `90mm`.
  - Firmware bắt buộc gom toàn bộ định nghĩa chân vào **1 file duy nhất `pins.h`** để đổi chân trong 1 dòng nếu cần.

---

## 3. Tách Trạng thái Nguồn (`12V` / `UPS`) khỏi Thứ tự Ưu tiên Mã Cảnh báo (`AlarmCode`)

- **Hiện trạng lệch giữa 2 tài liệu:**
  - Trong `docs/SPECS/` và `app_web/simulator/`: Khi rút nguồn `12V`, hệ thống vào `UPS_BATTERY_MODE` và gán `alarm_code = POWER_LOSS_12V` ở mức ưu tiên cao hơn `DOOR_OPEN_HOLD`.
  - Trong `docs/NGUYEN_LY_HOAT_DONG.md` (Yêu cầu `#1.1`): Lưu ý khi đang xách thùng vận chuyển bằng pin UPS (mặc định không có `12V`), nếu giữ `POWER_LOSS_12V` đè cứng thì sẽ **che mất cảnh báo `DOOR_OPEN_TOO_LONG` (`> 10s`) và `TEMP_OUT_OF_RANGE`**.
- **Hướng dẫn tạm thời khi code ngay hôm nay:**
  - **Vai trò 3 (Firmware) & Vai trò 5 (Lưu đồ báo cáo / UI):**
    - Về **khóa tải phần cứng**: Hễ `pwr_12v == false` (`UPS_BATTERY_MODE`), bắt buộc khóa cứng `PELTIER_EN = LOW`, `RPWM = 0`, `LPWM = 0`, `HUMIDIFIER = LOW` (không thay đổi).
    - Về **hiển thị & xét `alarm_code`**: Viết hàm `evaluateAlarmCode()` tách riêng với hàm khóa tải để ưu tiên cảnh báo an toàn mẫu:  
      `Lỗi phần cứng Fail-Safe` **>** `DOOR_OPEN_TOO_LONG` **>** `TEMP_OUT_OF_RANGE` **>** `HUM_OUT_OF_RANGE (khi rh_set > 0)` **>** `POWER_LOSS_12V`.

---

## 4. Quy trình Kiểm tra Đá Gel, Chu trình Xuất kho & Mã QR OTP 2 Nhịp (`server_ack_code`)

- **Hiện trạng:**
  - `docs/NGUYEN_LY_HOAT_DONG.md` (Mục `1.3`, `1.5`, `1.6` & Yêu cầu `#2`) mô tả quy trình mở rộng: kiểm tra đá gel đầu ca, 5 chế độ màn hình TFT (ẩn QR mặc định, chỉ hiện QR OTP đếm ngược `30–60s` khi nhấn nút), lệnh *"Chuẩn bị Xuất kho"* (`Sub-cool` → thổi nguội mặt nóng → còi `PING`) và luồng quét QR 2 nhịp kèm `server_ack_code`.
  - Bộ `docs/SPECS/specs for AI/02_MQTT_SCHEMA_AND_HASH.md` và `04_APP_WEB_CONTRACT.md` hiện chưa khai báo các trường mở rộng này (`token` OTP, `server_ack_code`, lệnh `PREPARE_DISPATCH`, trạng thái đơn nháp `WAITING_FOR_SAMPLE`).
- **Hướng dẫn triển khai theo 2 bước an toàn (Không làm chậm tiến độ tuần này):**
  1. **Bước 1 (Làm ngay tuần này `29/12/2026 – 05/01/2027`):** Cả nhóm dựng xong khung cốt lõi chạy thông 100% theo `docs/SPECS/` hiện hành (Đọc cảm biến, PID/Hysteresis, Chuỗi băm 19 trường `SHA-256` khớp 2 Golden Test Vectors, `LittleFS` `/sync`, MQTT Ingest, DB, 3 trang Web & Smart Contract).
  2. **Bước 2 (Họp chốt nâng cấp `SPECS v1.2.0`):** Sau khi **Lê Quý Thiện (Vai trò 3)**, **Trần Trọng Nhân (Vai trò 4)** và **Võ Thanh Thư (Vai trò 5)** đọc xong `docs/NGUYEN_LY_HOAT_DONG.md` và phản hồi với **Nhóm trưởng Trương Tấn Duy**, nhóm sẽ chốt chính thức các trường JSON bổ sung (nếu có) vào `00_SYSTEM_SPEC.md` để cập nhật đồng bộ cho Firmware, Simulator, Backend và Frontend.

---

## 5. Bảo mật Git & Phân quyền GitHub (Nhắc nhở chung)

1. **Không commit `.env` / Private Key:** Repo đang làm việc với ví Blockchain Testnet (Sepolia / Polygon Amoy) và cấu hình Wi-Fi. Chỉ commit `.env.example`, tuyệt đối không commit `.env` thật.
2. **Kiểm tra quyền Push GitHub:** Thành viên nào chưa thấy quyền `Write` trên `https://github.com/UniTeam-2/Thung_Lanh` phải báo ngay cho Nhóm trưởng để gửi/chấp nhận lời mời Collaborator trước khi push nhánh cá nhân (`mechanical`, `hardware`, `firmware`, `backend`, `frontend`).
