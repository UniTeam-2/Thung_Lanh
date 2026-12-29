# Frontend Web Dashboard, Mobile QR GPS & Blockchain Verifier (`app_web/frontend`)

- **Phụ trách chính:** **Võ Thanh Thư** *(Vai trò 5 — Nhánh Git: `frontend`)*
- **Đặc tả bắt buộc tuân thủ:**
  - Đặc tả Mẹ: [`../../docs/SPECS/00_SYSTEM_SPEC.md`](../../docs/SPECS/00_SYSTEM_SPEC.md)
  - Hợp đồng REST API, WebSocket & 3 Route giao diện: [`../../docs/SPECS/specs for AI/04_APP_WEB_CONTRACT.md`](../../docs/SPECS/specs%20for%20AI/04_APP_WEB_CONTRACT.md)
  - Kiến trúc tách tầng để chuyển sang App Flutter `.apk` (Phase 2): [`../../docs/SPECS/specs for AI/05_APP_SETUP_AND_FLUTTER_CONTEXT.md`](../../docs/SPECS/specs%20for%20AI/05_APP_SETUP_AND_FLUTTER_CONTEXT.md)
  - Kịch bản 6 Testcase đo đạc thực nghiệm cho báo cáo: [`../../docs/SPECS/specs for human/04_SIMULATION_TEST_SPEC.md`](../../docs/SPECS/specs%20for%20human/04_SIMULATION_TEST_SPEC.md)
  - Lưu ý chờ chốt bổ sung: [`../../NOTICE/README.md`](../../NOTICE/README.md)

## Quy tắc kiến trúc bắt buộc (Chuẩn bị cho Phase 2 Flutter)
1. **Tách biệt hoàn toàn tầng dữ liệu:** Toàn bộ lệnh gọi REST API và WebSocket phải đặt trong `src/services/api.ts` và `src/services/ws.ts`; toàn bộ interface đặt trong `src/types/coldchain.ts` (không gọi `fetch()` trực tiếp trong component UI).
2. **Thiết kế Mobile-First (`360–430px`) cho 3 route chính:**
   - `/dashboard`: Trạng thái & cảnh báo realtime, biểu đồ đôi Nhiệt–Ẩm + xung `RPWM`, tính Overshoot/Ripple, điều khiển 2 chiều (`t_set`, `rh_set`, `HYSTERESIS`/`PID`), xuất file CSV.
   - `/qr`: Quét mã QR từ màn hình TFT (hoặc từ Simulator `http://localhost:4099`), lấy tọa độ GPS trình duyệt (yêu cầu chạy trên **HTTPS** cho iOS Safari & Android Chrome) và gửi biên bản bàn giao.
   - `/trace/:boxId`: Bản đồ hành trình `Leaflet` + timeline sự kiện + kiểm định Blockchain 3 tầng (Xanh/Đỏ chỉ rõ `seq` bị sửa + link Explorer) + bảng Demo Tamper/Restore.

## Các mốc nghiệm thu chính
- **`KPI-W1` (`15/01/2027`):** Hoàn thành Web Dashboard 2 chiều và trang Mobile QR Check-in GPS chạy trên HTTPS.
- **`KPI-W2` (`06/02/2027` – `18/02/2027`):** Hoàn thành trang Truy xuất & Verify Blockchain; chủ trì đo đủ **6 Testcase thực nghiệm**, xuất đồ thị và biên tập hoàn chỉnh Báo cáo & Slide bảo vệ.
