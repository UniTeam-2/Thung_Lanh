# Hồ sơ Hộp Điện Tử Khoang Khô Formex 5 mm — Bàn giao Vai trò 2 (Trương Tấn Duy)

- **Người lập:** **Cao Minh Thiện** *(Vai trò 1 — Cơ khí & Nhiệt – Động lực, nhánh `mechanical`)*
- **Người nhận chốt:** **Trương Tấn Duy** *(Nhóm trưởng — Vai trò 2: Điện tử & PCB Carrier Board)*
- **Tương thích thùng thực tế:** **Thùng Đá 8 Duy Tân (No.1434 — `307 × 225 × 223 mm`, `5.8 Lít`)**

---

## 1. Danh sách file SOLIDWORKS 2027 & Ảnh chụp 3D

| File | Nội dung |
| :--- | :--- |
| [`Hop_Formex_5mm_180x120x70.SLDPRT`](./Hop_Formex_5mm_180x120x70.SLDPRT) | Bản gốc SOLIDWORKS 2027 hoàn chỉnh (6 tấm Formex `5 mm` + 4 cục đệm góc + toàn bộ lỗ khoét HIỆN mặt trước & hông phải) |
| [`Hop_Formex_5mm_180x120x70.STEP`](./Hop_Formex_5mm_180x120x70.STEP) | File `.STEP` xuất trực tiếp từ SOLIDWORKS 2027 |
| [`Hop_Formex_5mm_MoNap_BenTrong.SLDPRT`](./Hop_Formex_5mm_MoNap_BenTrong.SLDPRT) | Bản mở nắp thể hiện **Phần ẨN bên trong**: 4 trụ ốc M3 + vùng PCB `115 × 85 mm` + `BTS7960` + khay pin `18650` + lỗ luồn dây `Ø 18 mm` |
| [`Hop_Formex_5mm_MoNap_BenTrong.STEP`](./Hop_Formex_5mm_MoNap_BenTrong.STEP) | File `.STEP` bản mở nắp bên trong |
| [`Hop_Formex_5mm_MatTruoc_3D.png`](./Hop_Formex_5mm_MatTruoc_3D.png) | Ảnh 3D góc Isometric mặt trước & hông phải (gửi Duy duyệt phần HIỆN) |
| [`Hop_Formex_5mm_BenTrong_PCB_3D.png`](./Hop_Formex_5mm_BenTrong_PCB_3D.png) | Ảnh 3D mở nắp bên trong (gửi Duy duyệt vùng PCB & 4 trụ ốc M3) |

---

## 2. Bảng cắt 6 tấm Formex 5 mm + 4 cục đệm góc

- **Phủ bì hộp:** `180 × 120 × 70 mm` *(Ngang `X` × Cao `Y` × Sâu `Z`)*
- **Lọt lòng:** `170 × 110 × 60 mm`

| STT | Chi tiết | Số lượng | Kích thước (`mm`) | Ghi chú lắp ghép |
| :-: | :--- | :-: | :---: | :--- |
| 1 | Mặt trước *(Nắp mở được)* | `1` | `180 × 120 × 5` | Bắt 4 vít M3 vào 4 cục đệm góc (**không dán chết keo 502**) |
| 2 | Mặt lưng *(Áp sát thùng lạnh)* | `1` | `180 × 120 × 5` | Gắn 4 trụ ốc M3 bắt PCB + khoét lỗ luồn dây `Ø 18 mm` |
| 3 | Tấm trên & tấm dưới | `2` | `180 × 60 × 5` | Kẹp giữa mặt trước và mặt lưng |
| 4 | Tấm hông trái & hông phải | `2` | `110 × 60 × 5` | Kẹp lọt giữa tấm trên/dưới; hông phải khoét `XT60` + khe tản nhiệt |
| 5 | Cục đệm bắt vít góc trong | `4` | `15 × 15 × 15` | Dán tại 4 góc trong tiếp giáp nắp (`X=5..20 / 160..175`, `Y=5..20 / 100..115`, `Z=50..65`) |

---

## 3. Tọa độ Vùng PCB Carrier Board & 4 Trụ ốc M3 (Chốt cho Vai trò 2)

Hệ tọa độ gốc `(0, 0)` tại **góc Dưới-Trái phủ bì mặt lưng** (`X` hướng sang phải `0..180 mm`, `Y` hướng lên trên `0..120 mm`, mặt trong lưng hộp tại `Z = 5 mm`):

- **Kích thước tối đa PCB Carrier Board:** **`115.0 × 85.0 mm`** *(vùng `X ∈ [10.0, 125.0]`, `Y ∈ [17.5, 102.5]`)*
- **Trụ ốc M3:** Cao `8 mm` (`Z = 5..13 mm`), đường kính ngoài `Ø 6 mm`, lỗ tâm `Ø 3 mm` (cách mép PCB `4.0 mm` mỗi cạnh)
- **Khoảng cách tâm lỗ ốc trên PCB (Hole-to-Hole Pitch):** **`107.0 × 77.0 mm`**

| Trụ ốc M3 | Tọa độ trên mặt lưng `(X, Y)` | Tọa độ trên PCB `(u, v)` |
| :--- | :---: | :---: |
| **Trụ 1 (Dưới – Trái)** | `(14.0, 21.5) mm` | `(4.0, 4.0) mm` |
| **Trụ 2 (Dưới – Phải)** | `(121.0, 21.5) mm` | `(111.0, 4.0) mm` |
| **Trụ 3 (Trên – Trái)** | `(14.0, 98.5) mm` | `(4.0, 81.0) mm` |
| **Trụ 4 (Trên – Phải)** | `(121.0, 98.5) mm` | `(111.0, 81.0) mm` |

---

## 4. Tọa độ các lỗ khoét (Phân rõ HIỆN vs. ẨN)

| Mặt | Hạng mục khoét | Kích thước (`mm`) | Vị trí tâm / phạm vi (`mm`) |
| :--- | :--- | :---: | :--- |
| **Mặt trước (HIỆN)** | Cửa sổ kính `TFT 2.4"` | `50 × 38` | `X ∈ [65, 115]`, `Y ∈ [62, 100]` *(che viền mạch đỏ vào trong)* |
| **Mặt trước (HIỆN)** | 4 lỗ nút nhấn (`MODE, UP, DOWN, OK`) | `4 × Ø 6.5` | `Y = 34`, `X = 60, 80, 100, 120` *(bước `20 mm`)* |
| **Mặt trước (HIỆN)** | Lỗ LED trạng thái | `Ø 5.0` | `(X = 148, Y = 96)` *(góc trên phải)* |
| **Mặt trước (HIỆN)** | Lưới còi `PING` (`4 khe`) | `4 × (15 × 2)` | `X ∈ [140.5, 155.5]`, `Y = 74, 68, 62, 56` |
| **Mặt trước (HIỆN)** | 4 lỗ vít góc M3 giữ nắp | `4 × Ø 3.2` | `(12.5, 12.5)`, `(167.5, 12.5)`, `(12.5, 107.5)`, `(167.5, 107.5)` |
| **Hông phải (HIỆN)** | Giắc nguồn tổng 12V (`XT60`) | `16 × 8.5` | `Z ∈ [22, 38]`, `Y ∈ [18, 26.5]` *(đo lại giắc thật trước khi cắt)* |
| **Hông phải (HIỆN)** | 4 khe tản nhiệt `BTS7960` | `4 × (30 × 3)` | `Z ∈ [18, 48]`, `Y = 54, 62, 70, 78` |
| **Mặt lưng (ẨN)** | Lỗ luồn dây sang Khoang Lạnh | `Ø 18.0` | `(X = 148, Y = 25)` *(bịt kín bằng keo Silicon trung tính)* |
