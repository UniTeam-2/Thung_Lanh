# Thư mục `specs for human` — Đặc tả chi tiết cho thành viên nhóm

Thư mục này chứa các **Đặc tả Con** viết theo phong cách dễ đọc cho con người (có giải thích nguyên lý vật lý, sơ đồ Mermaid, bảng đấu nối, ví dụ minh họa và kịch bản nghiệm thu phục vụ làm mạch, code và viết báo cáo Đồ án 1).

Mọi hằng số, mã lỗi (`alarm_code`), trạng thái (`state`) và giới hạn an toàn đều tham chiếu từ Đặc tả Mẹ: [00_SYSTEM_SPEC.md](../00_SYSTEM_SPEC.md).

## Danh mục Đặc tả Con & Bảng giao KPI

| File | Đối tượng nhận KPI | Nội dung trọng tâm | Trạng thái |
| :--- | :--- | :--- | :---: |
| [01_HARDWARE_CONTROL_SPEC.md](./01_HARDWARE_CONTROL_SPEC.md) | Vai trò 1 (Cơ khí), Vai trò 2 (Điện/PCB), Vai trò 3 (Nhúng) | Kết cấu thùng & chống cầu nhiệt, sơ đồ nguồn/UPS `IP5306`, bảng 22 chân GPIO, chuẩn PCB 2 lớp, luật `HYSTERESIS`/`PID-PWM`, Fail-Safe & UI TFT QR. | Hoàn thành (`v1.0`) |
| [02_MQTT_HASH_SPEC.md](./02_MQTT_HASH_SPEC.md) | Vai trò 3 (Nhúng), Vai trò 4 (Backend), Vai trò 5 (Frontend) | Hợp đồng 7 Topic MQTT, JSON Schema, công thức chuỗi Canonical `SHA-256` (19 trường + 2 Test Vector chuẩn vàng) & cơ chế lưu/đồng bộ bù `LittleFS`. | Hoàn thành (`v1.0`) |
| [03_WEB_API_BLOCKCHAIN_SPEC.md](./03_WEB_API_BLOCKCHAIN_SPEC.md) | Vai trò 4 (Backend/Blockchain), Vai trò 5 (Frontend/QA) | Lược đồ 5 bảng DB, Smart Contract `ColdChainAnchor.sol`, kiểm định toàn vẹn 3 tầng, REST/WebSocket API & 3 màn hình Web/QR GPS. | Hoàn thành (`v1.0`) |
| [04_SIMULATION_TEST_SPEC.md](./04_SIMULATION_TEST_SPEC.md) | Cả 5 thành viên & Nhóm trưởng | Phương trình Simulator vật lý + 8 kịch bản tiêm lỗi, quy trình đo 6 Testcase báo cáo và **Ma trận KPI tổng hợp toàn nhóm theo mốc thời gian**. | Hoàn thành (`v1.0`) |
