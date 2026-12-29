# Thiết kế Cơ khí, Cách nhiệt & Bố trí Nhiệt – Khí động học (`mechanical`)

- **Phụ trách chính:** **Cao Minh Thiện** *(Vai trò 1 — Nhánh Git: `mechanical`)*
- **Tài liệu bắt buộc đọc:**
  - Nguyên lý vận hành & phối hợp Đá Gel + Sò Peltier: [`../docs/NGUYEN_LY_HOAT_DONG.md`](../docs/NGUYEN_LY_HOAT_DONG.md)
  - Đặc tả cơ khí, chống cầu nhiệt & vị trí lắp cảm biến: [`../docs/SPECS/specs for human/01_HARDWARE_CONTROL_SPEC.md`](../docs/SPECS/specs%20for%20human/01_HARDWARE_CONTROL_SPEC.md)
  - Lưu ý kỹ thuật chung: [`../NOTICE/README.md`](../NOTICE/README.md)

## Nội dung lưu trữ tại thư mục này
1. Bản vẽ kích thước thùng cách nhiệt PU/XPS (`6–8 Lít`), kích thước lỗ khoét cụm truyền nhiệt sò `TEC1-12706` + khối nhôm đệm xuyên vách (*Cold Spacer Block*).
2. Bản vẽ / kích thước **Hộp gá mạch điện tử bên ngoài (Khoang khô)** và vị trí ra dây/giắc cắm (`XT60`, `JST-XH`) bàn giao cho **Vai trò 2 (Trương Tấn Duy)** chốt kích thước PCB Carrier Board.
3. Sơ đồ bố trí khoang trong: vị trí đặt **Đá Gel tích lạnh (PCM)**, khay/mút hứng nước ngưng, cảm biến `SHT30` (cách đầu phun ẩm `>= 10–12 cm`), đầu dò `DS18B20` mặt nóng và công tắc từ `MC-38 (NC)` ở mép nắp (`<= 8 mm`).
4. Hình ảnh quá trình gia công, lắp ráp thực tế để đưa vào Báo cáo Đồ án 1.

## Các mốc nghiệm thu chính
- **`KPI-M1` (`04/01/2027`):** Hoàn thành vỏ thùng PU `6–8L`, lắp kín cụm sò `TEC1-12706` + 2 tản nhiệt + 2 quạt + công tắc từ `MC-38`, bàn giao kích thước hộp gá mạch cho Vai trò 2.
- **`KPI-M2` (`22/01/2027`):** Hoàn thiện chống thấm/hứng nước ngưng, cố định ống dẫn ẩm & vị trí `SHT30`, hoàn thiện thẩm mỹ bên ngoài thùng phục vụ đo đạc và demo.
