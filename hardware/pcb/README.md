# Thiết kế Sơ đồ Nguyên lý, Layout PCB Carrier Board 2 Lớp & Gerber (`hardware/pcb`)

- **Phụ trách chính:** **Trương Tấn Duy** *(Nhóm trưởng — Vai trò 2 — Nhánh Git: `hardware`)*
- **Tài liệu tham chiếu:**
  - Quy chuẩn thiết kế PCB 2 lớp & phân phối nguồn UPS `IP5306`: [`../../docs/SPECS/specs for human/01_HARDWARE_CONTROL_SPEC.md`](../../docs/SPECS/specs%20for%20human/01_HARDWARE_CONTROL_SPEC.md)
  - Bảng phân công 22 chân GPIO & danh sách chân cấm `ESP32-S3 N16R8`: [`../../firmware/modules/README.md`](../../firmware/modules/README.md)
  - Các lưu ý chờ chốt chân quạt trước khi xuất Gerber: [`../../NOTICE/README.md`](../../NOTICE/README.md)

## Cấu trúc lưu trữ đề xuất trong `hardware/pcb/`
- `schematic/` — File sơ đồ nguyên lý (EasyEDA / KiCad / Altium) + bản xuất `.pdf` để cả nhóm review chéo.
- `layout/` — File bố trí linh kiện & đi dây PCB 2 lớp (đường `12V >= 4.0mm`, tách `GND_POWER` và `GND_LOGIC` nối hình sao tại 1 điểm).
- `gerber/` — Gói `.zip` Gerber + Drill gửi nhà máy đặt in mạch.

## Checklist kiểm tra bắt buộc trước khi xuất Gerber (Hạn cứng `05/01/2027`)
- [ ] Tuyệt đối không chạm các chân cấm `ESP32-S3 N16R8`: `GPIO 35, 36, 37` (OPI PSRAM), `0, 3, 45, 46` (Strapping), `19, 20` (USB), `43, 44` (UART0).
- [ ] Nhánh nguồn `5V` cho mạch tạo ẩm siêu âm lấy trực tiếp từ `Mini560 5.0V`, **không** đi qua `OUT-5V` của `IP5306`.
- [ ] Có tụ bù `1000µF–2200µF / 10V` + `100nF` sát ngõ ra `OUT-5V` của `IP5306` chống sụt áp reset `ESP32-S3`.
- [ ] Có trở kéo xuống `10kΩ` tại chân `PELTIER_EN` (`GPIO 15`), `RPWM` (`GPIO 16`), `LPWM` (`GPIO 17`) và Gate MOSFET tạo ẩm để khóa tải an toàn khi vừa cấp điện/reset.
- [ ] Đã khớp kích thước bo và vị trí lỗ bắt ốc với hộp gá mạch của **Vai trò 1** và review chéo `pins.h` với **Vai trò 3**.
