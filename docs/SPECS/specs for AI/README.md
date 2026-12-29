# Thư mục `specs for AI` — Đặc tả chuẩn hóa ngữ cảnh cho AI Coding Agent

Thư mục này chứa các **Đặc tả Con tối ưu cho AI** (cô đọng, ít văn xuôi, tập trung vào **schema, interface, invariants, edge cases, acceptance criteria**) để nạp trực tiếp làm context khi dùng AI hỗ trợ viết code Firmware (`ESP32-S3`), Simulator, Backend, Frontend hoặc Smart Contract mà không bị lệch chuẩn giữa các thành viên.

Mọi định nghĩa chung (Enum, giới hạn an toàn, quy ước đơn vị) kế thừa từ Đặc tả Mẹ: [00_SYSTEM_SPEC.md](../00_SYSTEM_SPEC.md).

## Quy tắc viết file trong `specs for AI/`

1. **Ngắn gọn, có cấu trúc:** Dùng danh sách ràng buộc (`MUST`, `MUST NOT`), kiểu dữ liệu tường minh (TypeScript/JSON Schema/C++ struct) và ví dụ Input/Output cụ thể.
2. **Không lặp lại lý thuyết dài dòng:** Phần giải thích vật lý hay trình bày báo cáo để ở `specs for human/`.
3. **Đồng bộ phiên bản:** Mỗi file phải ghi rõ `Spec-Ref: 00_SYSTEM_SPEC.md` kèm phiên bản tham chiếu ở đầu trang (xem thêm các mục chờ nâng cấp tại [NOTICE/README.md](../../../NOTICE/README.md)).

## Danh mục Đặc tả Con cho AI

| File | Mục tiêu nạp Context sinh code | Trạng thái |
| :--- | :--- | :---: |
| [01_FIRMWARE_CONTEXT.md](./01_FIRMWARE_CONTEXT.md) | Hằng số chân GPIO `ESP32-S3 N16R8`, C++ structs/enums, kiến trúc 2 nhân FreeRTOS, PID/Hysteresis, Fail-Safe, LittleFS + SHA-256. | Hoàn thành (`v1.0`) |
| [02_MQTT_SCHEMA_AND_HASH.md](./02_MQTT_SCHEMA_AND_HASH.md) | Topic MQTT, TypeScript interfaces, công thức 19 trường Canonical String cho `SHA-256` + 2 Golden Test Vectors khớp 100% C++ ↔ Node/Python. | Hoàn thành (`v1.0`) |
| [03_SIMULATOR_CONTRACT.md](./03_SIMULATOR_CONTRACT.md) | Phương trình mô phỏng vật lý rời rạc (có tương tác chéo nhiệt–ẩm), lệnh CLI tiêm 8 kịch bản lỗi và chế độ `TIME_WARP`. | Hoàn thành (`v1.0`) |
| [04_APP_WEB_CONTRACT.md](./04_APP_WEB_CONTRACT.md) | Hợp đồng REST API (`/api/v1`), WebSocket events, chính sách neo lô Blockchain, kiểm định 3 tầng `/verify`, CSV UTF-8 BOM & 3 route Frontend. | Hoàn thành (`v1.0`) |
| [05_APP_SETUP_AND_FLUTTER_CONTEXT.md](./05_APP_SETUP_AND_FLUTTER_CONTEXT.md) | Chế độ nhấn giữ `BTN_MODE` mở `Wi-Fi SoftAP Captive Portal` (`APP_SETUP` non-blocking) & lộ trình chuyển Web sang Flutter `.apk` (`BLE 5.0`). | Hoàn thành (`v1.1`) |
