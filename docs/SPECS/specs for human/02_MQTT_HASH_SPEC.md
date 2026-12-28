# ĐẶC TẢ GIAO THỨC MQTT, CHUỖI BĂM SHA-256 & ĐỒNG BỘ OFFLINE

- **Mã tài liệu:** `HUMAN-SPEC-02`
- **Tham chiếu Đặc tả Mẹ:** [00_SYSTEM_SPEC.md](../00_SYSTEM_SPEC.md) (`v1.0.0`)
- **Đối tượng áp dụng & Tính KPI:**
  - **Vai trò 3:** Lập trình Nhúng (`ESP32-S3`)
  - **Vai trò 4:** Backend, Database & Blockchain
  - **Vai trò 5:** Frontend Web/Mobile & QA

---

## 1. Kiến trúc Giao tiếp MQTT 2 Chiều

Toàn bộ giao tiếp thời gian thực giữa Thiết bị (`ESP32-S3` hoặc `Simulator`) và `Backend Server` đi qua MQTT Broker chuẩn `MQTT v3.1.1 / v5.0` (hỗ trợ TCP `1883` cho mạng nội bộ/dev và TLS `8883` cho Cloud Broker như EMQX / HiveMQ).

### 1.1. Cây Topic MQTT chuẩn (`Namespace: coldchain/v1`)

Với `{box_id}` tuân thủ định dạng `BOX_N32_XX` (mặc định thùng chính là `BOX_N32_01`):

| Topic đầy đủ | Chiều truyền | QoS | Retain | Tần suất / Điều kiện gửi |
| :--- | :---: | :-: | :-: | :--- |
| `coldchain/v1/{box_id}/telemetry` | Thiết bị → Backend | `0` *(hoặc `1`)* | `false` | Định kỳ **`2 giây/lần`** khi có nguồn `12V`; giãn **`10 giây/lần`** khi ở `UPS_BATTERY_MODE`. |
| `coldchain/v1/{box_id}/event` | Thiết bị → Backend | `1` | `false` | Gửi **ngay lập tức** khi xảy ra sự kiện mở/đóng nắp, mất/có điện `12V`, kích hoạt/xóa lỗi, đổi cấu hình. |
| `coldchain/v1/{box_id}/sync` | Thiết bị → Backend | `1` | `false` | Đẩy bù từng lô (tối đa **`10` bản ghi/gói**) từ `LittleFS` sau khi kết nối lại mạng. |
| `coldchain/v1/{box_id}/sync_ack` | Backend → Thiết bị | `1` | `false` | Backend xác nhận đã lưu an toàn tới số thứ tự `ack_seq`. |
| `coldchain/v1/{box_id}/cmd` | Backend → Thiết bị | `1` | `false` | Lệnh điều khiển từ Web Dashboard (đổi `t_set`, `rh_set`, `mode`, yêu cầu trạng thái). |
| `coldchain/v1/{box_id}/cmd_ack` | Thiết bị → Backend | `1` | `false` | Thiết bị phản hồi kết quả nhận và áp dụng lệnh theo `cmd_id`. |
| `coldchain/v1/{box_id}/status` | Thiết bị → Backend | `1` | `true` | Gửi khi vừa kết nối (`ONLINE`) và đăng ký **LWT (Last Will)** tự phát `OFFLINE` khi rớt mạng đột ngột. |

---

## 2. Quy tắc Chuỗi Băm `SHA-256` (Local Hash Chain)

Đây là hợp đồng mật mã cốt lõi của đề tài: **mọi bản ghi `TELEMETRY` và `EVENT` sinh ra trên `ESP32-S3` (kể cả lúc có mạng hay mất mạng) đều được đánh số `seq` tăng dần liên tục và nối băm với bản ghi ngay trước đó.**

### 2.1. Hằng số Khởi nguyên & Giá trị Đặc biệt (Sentinels)
- **`GENESIS_HASH` (dùng làm `prev_hash` cho bản ghi đầu tiên `seq = 1`):**
  ```text
  0000000000000000000000000000000000000000000000000000000000000000
  ```
  *(Đúng 64 ký tự `'0'` viết thường).*
- **Quy ước số thực khi lỗi cảm biến (tránh lệch chuỗi `"NaN"` giữa C++ và JS/Python):**
  - Khi `SHT30` lỗi đọc: gán cứng `t_box = -999.00`, `rh_box = -999.00`.
  - Khi `DS18B20` đứt dây/lỗi đọc: gán cứng `t_hot = -127.00`.
- **Quy tắc chống âm không (`-0.00`):** Trước khi format chuỗi `.2f`, nếu `abs(x) < 0.005` thì bắt buộc gán `x = 0.0` để luôn xuất `"0.00"`, không bao giờ xuất `"-0.00"`.

### 2.2. Công thức Chuỗi Canonical (`19` trường ngăn cách bởi dấu `|`)

Chuỗi đầu vào đưa vào hàm `SHA-256` (mã hóa ASCII/UTF-8, không khoảng trắng thừa, không xuống dòng ở cuối) có đúng **19 trường theo thứ tự cố định**:

```text
{box_id}|{seq}|{ts}|{ts_synced_int}|{msg_type}|{state}|{mode}|{alarm_code}|{t_box:.2f}|{rh_box:.2f}|{t_hot:.2f}|{t_set:.2f}|{rh_set:.2f}|{rpwm}|{lpwm}|{hum_int}|{door_int}|{pwr_int}|{prev_hash}
```

Trong đó:
- `ts_synced_int`, `hum_int`, `door_int`, `pwr_int`: chuyển từ `boolean` sang ký tự `'1'` (`true`) hoặc `'0'` (`false`).
- `msg_type` trong chuỗi Canonical chỉ nhận **`TELEMETRY`** hoặc **`EVENT`** (là loại bản ghi gốc lúc sinh ra). Khi gửi bù qua topic `/sync`, bản ghi vẫn giữ nguyên `msg_type`, `seq`, `prev_hash` và `hash` gốc để Backend kiểm tra lại khớp 100%.
- Đầu ra `hash`: Chuỗi **64 ký tự hex viết thường (`[0-9a-f]{64}`)**.

### 2.3. Bộ Test Vector Chuẩn Vàng (Bắt buộc dùng để Unit Test cả Nhúng & Backend)

- **Bản ghi 1 (`seq = 1`, `TELEMETRY`):**
  - Chuỗi Canonical đầu vào:
    ```text
    BOX_N32_01|1|1798368000|1|TELEMETRY|NORMAL_CONTROL|PID|NONE|15.25|64.80|42.10|15.00|65.00|180|0|0|0|1|0000000000000000000000000000000000000000000000000000000000000000
    ```
  - Kết quả `SHA-256` (`hash` của `seq = 1`):
    ```text
    f1e5529b65fa6b0f39bf5469922cc5930d06820494d7080c988204ce18645bb0
    ```

- **Bản ghi 2 (`seq = 2`, `EVENT` mở nắp nối tiếp `H1`):**
  - Chuỗi Canonical đầu vào:
    ```text
    BOX_N32_01|2|1798368002|1|EVENT|DOOR_OPEN_HOLD|PID|NONE|15.40|65.10|42.30|15.00|65.00|180|0|0|1|1|f1e5529b65fa6b0f39bf5469922cc5930d06820494d7080c988204ce18645bb0
    ```
  - Kết quả `SHA-256` (`hash` của `seq = 2`):
    ```text
    3e04bef7cbb068047e23c2735c5a0b81f1de134f84fafab2a1391a74ea93c560
    ```

---

## 3. Đặc tả Cấu trúc JSON Từng Gói Tin

### 3.1. Gói `TELEMETRY` (`coldchain/v1/{box_id}/telemetry`)
```json
{
  "box_id": "BOX_N32_01",
  "seq": 1,
  "ts": 1798368000,
  "ts_synced": true,
  "msg_type": "TELEMETRY",
  "state": "NORMAL_CONTROL",
  "mode": "PID",
  "alarm_code": "NONE",
  "t_box": 15.25,
  "rh_box": 64.80,
  "t_hot": 42.10,
  "t_set": 15.00,
  "rh_set": 65.00,
  "rpwm": 180,
  "lpwm": 0,
  "humidifier": false,
  "door_open": false,
  "pwr_12v": true,
  "prev_hash": "0000000000000000000000000000000000000000000000000000000000000000",
  "hash": "f1e5529b65fa6b0f39bf5469922cc5930d06820494d7080c988204ce18645bb0"
}
```

### 3.2. Gói `EVENT` (`coldchain/v1/{box_id}/event`)
Bao gồm đầy đủ 20 trường y hệt `TELEMETRY` (để tự kiểm chứng được `hash`) và **thêm 2 trường ngữ cảnh sự kiện** `event_name` + `cmd_src`:
- Các giá trị `event_name` hợp lệ: `DOOR_OPEN`, `DOOR_CLOSE`, `POWER_LOSS`, `POWER_RESTORED`, `FAULT_TRIGGERED`, `FAULT_CLEARED`, `CONFIG_CHANGED`.

```json
{
  "box_id": "BOX_N32_01",
  "seq": 2,
  "ts": 1798368002,
  "ts_synced": true,
  "msg_type": "EVENT",
  "event_name": "DOOR_OPEN",
  "cmd_src": "SYSTEM_FAILSAFE",
  "state": "DOOR_OPEN_HOLD",
  "mode": "PID",
  "alarm_code": "NONE",
  "t_box": 15.40,
  "rh_box": 65.10,
  "t_hot": 42.30,
  "t_set": 15.00,
  "rh_set": 65.00,
  "rpwm": 180,
  "lpwm": 0,
  "humidifier": false,
  "door_open": true,
  "pwr_12v": true,
  "prev_hash": "f1e5529b65fa6b0f39bf5469922cc5930d06820494d7080c988204ce18645bb0",
  "hash": "3e04bef7cbb068047e23c2735c5a0b81f1de134f84fafab2a1391a74ea93c560"
}
```

### 3.3. Gói Đồng bộ bù Offline `SYNC` & `SYNC_ACK`
- **`coldchain/v1/{box_id}/sync` (Thiết bị → Backend):**
```json
{
  "box_id": "BOX_N32_01",
  "msg_type": "SYNC",
  "batch_id": "SYNC_105_114",
  "from_seq": 105,
  "to_seq": 114,
  "records": [
    { "...nguyên vẹn object JSON của seq 105..." },
    { "...nguyên vẹn object JSON của seq 106..." }
  ]
}
```
- **`coldchain/v1/{box_id}/sync_ack` (Backend → Thiết bị):**
```json
{
  "box_id": "BOX_N32_01",
  "batch_id": "SYNC_105_114",
  "ack_seq": 114,
  "status": "OK"
}
```
*(Backend xử lý **Idempotent** theo khóa duy nhất `(box_id, seq)`: nếu nhận trùng `seq` đã có trong DB và khớp `hash` thì bỏ qua êm, vẫn trả `ack_seq` bình thường).*

### 3.4. Gói Lệnh điều khiển 2 chiều `CMD` & `CMD_ACK`
- **`coldchain/v1/{box_id}/cmd` (Backend → Thiết bị):**
```json
{
  "cmd_id": "CMD_1798368120_01",
  "box_id": "BOX_N32_01",
  "ts": 1798368120,
  "action": "SET_CONFIG",
  "cmd_src": "WEB_CMD",
  "payload": {
    "t_set": 8.00,
    "rh_set": 65.00,
    "mode": "PID"
  }
}
```
*(Các `action` hỗ trợ: `SET_CONFIG`, `REQUEST_STATUS`, `CLEAR_FAULT`).*

- **`coldchain/v1/{box_id}/cmd_ack` (Thiết bị → Backend):**
```json
{
  "cmd_id": "CMD_1798368120_01",
  "box_id": "BOX_N32_01",
  "ts": 1798368121,
  "result": "ACCEPTED",
  "applied": {
    "t_set": 8.00,
    "rh_set": 65.00,
    "mode": "PID"
  },
  "message": "Config saved to NVS"
}
```
*(Các `result`: `ACCEPTED`, `CLAMPED` nếu vượt biên bị cắt về giới hạn an toàn, `REJECTED` nếu sai định dạng).*

### 3.5. Gói Trạng thái kết nối `STATUS` (`coldchain/v1/{box_id}/status`, Retain = `true`)
- **Khi kết nối thành công:**
```json
{
  "box_id": "BOX_N32_01",
  "online": true,
  "ts": 1798368000,
  "fw_version": "1.0.0",
  "ip": "192.168.1.50",
  "rssi": -58,
  "last_seq": 114,
  "last_hash": "a8c91e..."
}
```
- **Gói LWT (Broker tự phát khi mất kết nối quá Keep-Alive `15s`):**
```json
{
  "box_id": "BOX_N32_01",
  "online": false
}
```

---

## 4. Cơ chế Lưu trữ `LittleFS`, `NVS` & Phục hồi sau Mất điện trên `ESP32-S3`

```mermaid
sequenceDiagram
    participant Loop as Vòng sinh bản ghi (Core 1)
    participant FS as LittleFS + NVS (16MB Flash)
    participant Net as Task MQTT Sync (Core 0)
    participant BE as MQTT Broker / Backend

    Loop->>FS: 1. Tạo seq = last_seq + 1, tính SHA-256 nối vào last_hash
    Loop->>FS: 2. Ghi trọn 1 dòng JSONL (/logs/seg_XXXX.jsonl) -> flush() -> close()
    alt Đang có mạng MQTT & không tồn đọng Offline
        Net->>BE: 3a. Publish thẳng /telemetry hoặc /event
        Net->>FS: 4a. Cập nhật con trỏ synced_seq = seq
    else Đang mất mạng hoặc còn bản ghi cũ chưa gửi
        Note over FS,Net: Giữ an toàn trong LittleFS
        Net->>BE: 3b. Khi có mạng lại: đọc từ (synced_seq + 1) gửi từng lô 10 bản ghi lên /sync
        BE-->>Net: 4b. Trả /sync_ack (ack_seq)
        Net->>FS: 5b. Lưu synced_seq = ack_seq vào NVS & xóa file segment cũ đã sync hết
    end
```

1. **Tổ chức file xoay vòng theo Segment trên `LittleFS`:**
   - Chia phân vùng `LittleFS` tối thiểu `8 MB` trên Flash `16 MB`.
   - Không ghi dồn vào 1 file khổng lồ duy nhất (tránh chậm khi đọc cuối file). Chia thành các file `/logs/seg_00001.jsonl`, mỗi file chứa tối đa **`500 dòng`** (`~180 KB`). Với `8 MB`, thùng lưu offline liên tục được **hơn `20.000` bản ghi** (> `11 giờ` ở chu kỳ `2s`, hoặc > `55 giờ` ở chu kỳ `10s`).
   - Mỗi dòng kết thúc bằng `\n`. Khi khởi động (`INIT`), quét file segment mới nhất: nếu dòng cuối không kết thúc bằng `}\n` hoặc lỗi parse JSON/lệch hash (do sập nguồn đúng lúc đang ghi Flash), **cắt bỏ dòng cụt đó** và lấy `seq` + `hash` của dòng hợp lệ liền trước làm `last_seq` và `last_hash`.
2. **Bảo vệ tuổi thọ Flash đối với `NVS`:**
   - `t_set`, `rh_set`, `mode`: Ghi vào `NVS` ngay khi người dùng bấm nút hoặc nhận `CMD` (tần suất thấp).
   - `synced_seq`: Chỉ ghi cập nhật vào `NVS` mỗi khi kết thúc 1 đợt đồng bộ bù `/sync` hoặc định kỳ `60 giây/lần` (tránh ghi `NVS` mỗi `2 giây` gây mòn Flash).

---

## 5. Bảng KPI & Tiêu chí Nghiệm thu Giao thức (Vai trò 3, 4, 5)

| Vai trò | Hạng mục bàn giao | Chỉ số KPI đo lường đạt yêu cầu (Pass Criteria) | Hạn chót khuyến nghị |
| :--- | :--- | :--- | :---: |
| **Vai trò 3 (Nhúng)** | Module Hash Chain + LittleFS + MQTT Client không chặn | 1. Hàm băm C++ trên `ESP32-S3` chạy ra **khớp 100% từng ký tự** với 2 Test Vector ở Mục 2.3.<br/>2. Rút nguồn đột ngột 5 lần khi đang chạy, cấp nguồn lại `seq` nối tiếp mượt, không đứt gãy `prev_hash`.<br/>3. Ngắt Wi-Fi 10 phút rồi bật lại: tự đẩy bù `/sync` đủ 100% bản ghi mà vòng điều khiển PID không bị khựng. | `<= 12/01/2027` |
| **Vai trò 4 (Backend)** | MQTT Worker thu thập + Bộ kiểm định Hash Chain + Xử lý `/sync` | 1. Hàm verify trên Backend khớp 100% 2 Test Vector ở Mục 2.3.<br/>2. Chống trùng bản ghi (`UNIQUE(box_id, seq)`) và phản hồi `/sync_ack` trong `< 500 ms`.<br/>3. Tự động sắp xếp đúng thứ tự `seq` khi bản tin `/telemetry` mới và `/sync` cũ về xen kẽ nhau. | `<= 08/01/2027` |
| **Vai trò 5 (Frontend)** | Giao diện hiển thị trạng thái kết nối, cảnh báo & gửi lệnh 2 chiều | 1. Khi thiết bị rớt mạng, Web chuyển trạng thái `OFFLINE` ngay theo LWT.<br/>2. Gửi lệnh chỉnh `t_set` / `mode`, hiển thị trạng thái chờ ACK và báo thành công/thất bại trong `< 2 giây`. | `<= 12/01/2027` |
