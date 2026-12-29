# AGENTS.md — Hướng dẫn cho AI Coding Agent (Đồ Án 1 — Nhóm 32: Thùng Lạnh IoT)

> **Repository:** `https://github.com/UniTeam-2/Thung_Lanh`  
> **Đề tài:** Thiết kế mô hình thùng lạnh giám sát và ổn định nhiệt độ, độ ẩm ứng dụng công nghệ IoT (`ESP32-S3 N16R8` + `SHT30/DS18B20/Peltier` + `MQTT` + `SHA-256 Hash Chain` + `Web/Mobile QR GPS` + `Blockchain Testnet`).

---

## 1. Quy trình tự động khi thành viên mở dự án hoặc bắt đầu phiên làm việc

Mỗi khi bắt đầu cuộc trò chuyện mới trong workspace này (đặc biệt khi thành viên hỏi *"hướng dẫn tôi bắt đầu"*, *"tôi cần làm gì"*, hoặc chuẩn bị code/vẽ mạch), AI **bắt buộc** thực hiện theo thứ tự:

1. **Xác định nhánh & thành viên hiện tại:**
   - Kiểm tra nhánh Git đang đứng (`git branch --show-current`) và tài khoản Git/GitHub (`git config user.name`, `gh auth status` nếu có).
   - Đối chiếu với bảng phân công ở **Mục 2** bên dưới.
   - Nếu chưa xác định được thành viên, hãy hỏi họ chọn tên theo bảng.
   - **Nếu đang đứng ở nhánh `main`** (và người dùng không phải Nhóm trưởng `SevDonor`): nhắc và hỗ trợ chuyển ngay sang nhánh được giao (`git checkout <ten-nhanh>`), rồi cập nhật từ `origin/main` (`git fetch origin && git merge origin/main`).
2. **Đọc bắt buộc trước khi làm việc:**
   - Luôn đọc **`NOTICE/README.md`** trước khi viết code hoặc sửa sơ đồ mạch (chứa 4 điểm kỹ thuật cần viết code mở chờ chốt `SPECS v1.2.0`).
   - Đọc **`PHAN_CONG.md`** để nắm mốc tiến độ hiện tại.
   - Đọc đầy đủ các file đặc tả ứng với vai trò của nhánh đang làm trong **Mục 2**.
3. **Chủ động hướng dẫn từng bước:**
   - Kiểm tra nhanh thư mục làm việc của thành viên đang có những file nào.
   - Đề xuất việc cần làm ngay tiếp theo theo đúng mốc trong `PHAN_CONG.md`, giải thích ngắn gọn, dễ hiểu bằng tiếng Việt.
   - Nếu là nhánh `backend` hoặc `frontend`, chủ động hướng dẫn chạy thử bộ giả lập **`app_web/simulator/`** (`npm install && npm start`, giao diện TFT ảo tại `http://localhost:4099`, MQTT Broker tại `mqtt://localhost:1883`, test bằng `npm test`).

---

## 2. Bảng định tuyến Thành viên — Nhánh — Tài liệu bắt buộc

| Thành viên | GitHub | Nhánh Git | Thư mục làm việc chính | Tài liệu BẮT BUỘC đọc |
| :--- | :--- | :---: | :--- | :--- |
| **Cao Minh Thiện** | `Chanhwaga2` | `mechanical` | `mechanical/` | `NOTICE/README.md`, `mechanical/README.md`, `docs/NGUYEN_LY_HOAT_DONG.md`, `docs/SPECS/specs for human/01_HARDWARE_CONTROL_SPEC.md` |
| **Trương Tấn Duy** *(Nhóm trưởng)* | `SevDonor` | `hardware` | `hardware/` | `NOTICE/README.md`, `hardware/pcb/README.md`, `docs/SPECS/specs for human/01_HARDWARE_CONTROL_SPEC.md`, `firmware/modules/README.md` |
| **Lê Quý Thiện** | `lethien2106-star` | `firmware` | `firmware/` | `NOTICE/README.md`, `firmware/modules/README.md`, `docs/SPECS/00_SYSTEM_SPEC.md`, `docs/SPECS/specs for AI/01_FIRMWARE_CONTEXT.md`, `docs/SPECS/specs for AI/02_MQTT_SCHEMA_AND_HASH.md` |
| **Trần Trọng Nhân** | `ttrongnhan18-ui` | `backend` | `app_web/backend/` | `NOTICE/README.md`, `app_web/backend/README.md`, `docs/SPECS/specs for AI/02_MQTT_SCHEMA_AND_HASH.md`, `docs/SPECS/specs for AI/03_SIMULATOR_CONTRACT.md`, `docs/SPECS/specs for AI/04_APP_WEB_CONTRACT.md`, `docs/SPECS/specs for human/03_WEB_API_BLOCKCHAIN_SPEC.md` |
| **Võ Thanh Thư** *(Nhóm phó)* | `vothanh06123-netizen` | `frontend` | `app_web/frontend/`, `docs/` | `NOTICE/README.md`, `app_web/frontend/README.md`, `docs/SPECS/specs for AI/04_APP_WEB_CONTRACT.md`, `docs/SPECS/specs for AI/05_APP_SETUP_AND_FLUTTER_CONTEXT.md`, `docs/SPECS/specs for human/04_SIMULATION_TEST_SPEC.md` |

---

## 3. Quy tắc cứng (BẮT BUỘC TUÂN THỦ)

1. **Không tự ý sửa `docs/SPECS/`:** Mọi đặc tả trong `docs/SPECS/` là nguồn chuẩn duy nhất (Single Source of Truth). Nếu cần thay đổi chân GPIO, ngưỡng cảm biến, hoặc JSON/MQTT Schema, hãy ghi chú đề xuất cho Nhóm trưởng (**Trương Tấn Duy**) duyệt và cập nhật đồng bộ trên `main`.
2. **Đúng nhánh — Không push thẳng lên `main` — Không tạo nhánh mới tùy tiện:**
   - GitHub Rulesets đang khóa `main` (chỉ merge qua Pull Request) và khóa quyền tạo nhánh mới (chỉ Admin).
   - Thành viên chỉ commit và push lên **đúng nhánh được giao** (`mechanical`, `hardware`, `firmware`, `backend`, `frontend`), sau đó tạo **Pull Request** vào `main`.
3. **Bảo mật tuyệt đối:**
   - Không bao giờ commit `.env`, `PRIVATE_KEY` ví Blockchain Testnet, mật khẩu Wi-Fi/MQTT thật, `node_modules/`, `.pio/`.
   - Luôn tạo/cập nhật file mẫu `.env.example` (để trống giá trị nhạy cảm).
4. **Tuân thủ 4 lưu ý mở trong `NOTICE/README.md`:**
   - Viết hàm kiểm tra độ ẩm `isValidRhSet(rh)` dạng cấu hình mở sẵn sàng cho `rh_set = 0.00` (OFF) hoặc `[40.0, 80.0]%`.
   - Firmware gom toàn bộ định nghĩa chân GPIO vào 1 file duy nhất `pins.h` (tránh tuyệt đối `GPIO 35, 36, 37` của OPI PSRAM và chân Strapping `0, 3, 45, 46`).
   - Tách riêng hàm khóa tải phần cứng khi mất `12V` (`UPS_BATTERY_MODE`) khỏi hàm xét mức ưu tiên `evaluateAlarmCode()`.
   - Hoàn thiện khung cốt lõi khớp 100% `docs/SPECS/` và 2 Golden Hash Vectors trước khi mở rộng lên `v1.2.0`.

---

## 4. Lệnh Git & Kiểm thử nhanh hay dùng

```bash
# 1. Cập nhật code mới nhất từ main về nhánh của mình trước khi làm
git fetch origin
git checkout <ten-nhanh-cua-ban>
git merge origin/main

# 2. Đẩy code sau khi làm xong
git status
git add .
git commit -m "feat(<ten-nhanh>): mô tả ngắn gọn"
git push origin <ten-nhanh-cua-ban>
```

```powershell
# Chạy bộ giả lập ESP32-S3 cho nhánh backend & frontend
cd app_web/simulator
npm install
npm start   # TFT ảo: http://localhost:4099 | MQTT: mqtt://localhost:1883
npm test    # Kiểm thử Golden Hash Vectors + State Machine + E2E
```
