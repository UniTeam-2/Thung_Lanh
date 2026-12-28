# Test cảm biến phát hiện mở nắp thùng (`MC-38`)

## 1. Tên module
`test_cong_tac_tu_mo_nap` — Kiểm thử công tắc từ gắn cửa `MC-38` (loại thường đóng `NC`).

## 2. Chức năng
* Đọc trạng thái đóng/mở nắp thùng lạnh qua mức logic số.
* Kiểm thử chống dội (debounce) để tránh ghi nhận nhiều sự kiện giả khi đóng/mở nắp.
* Đo thời gian nắp bị mở và phát sinh sự kiện `DOOR_OPEN` / `DOOR_CLOSE` phục vụ cảnh báo còi và ghi nhật ký chống can thiệp (Hash Chain / `LittleFS`).

## 3. Linh kiện sử dụng
* `ESP32-S3-DevKitC-1 N16R8`.
* Công tắc từ gắn cửa `MC-38` (loại thường đóng **`NC`**).
* Tụ gốm `100nF` (tùy chọn mắc song song để lọc nhiễu khi đi dây dài).
* Breadboard & dây cắm Dupont.

## 4. Phân công chân GPIO (`ESP32-S3 N16R8`)

| GPIO | Tên tín hiệu | Chế độ | Chức năng kết nối |
| :---: | :--- | :--- | :--- |
| `GPIO 5` | `PIN_DOOR_SENSOR` | Input (`INPUT_PULLUP`) | Một dây công tắc nối `GPIO 5`, dây còn lại nối `GND`. |

## 5. Lưu ý đấu nối & kiểm thử
* Với công tắc từ loại **`NC` (Normally Closed)**:
  * **Đóng nắp** (2 mảnh sát nhau) → tiếp điểm đóng → `GPIO 5 = LOW`.
  * **Mở nắp** (hoặc bị đứt dây) → tiếp điểm hở → `GPIO 5 = HIGH` (an toàn phát hiện cả trường hợp bị cắt dây).
* Kiểm tra khoảng cách nhạy tối đa giữa mảnh công tắc và mảnh nam châm trên mép nắp thùng thực tế để không báo giả khi nắp đóng kín.
