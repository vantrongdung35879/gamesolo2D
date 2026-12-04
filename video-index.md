# Thư viện video tham chiếu

Tất cả video do người dùng cung cấp, cùng định dạng: **720 × 1280, 30 fps, H.264 + AAC**.

| # | File | Thời lượng | Dung lượng | Trạng thái | Báo cáo |
|---|---|---|---|---|---|
| 1 | `FDown.vn_..._1d79.mp4` | 25.94 s | 2.20 MB | METADATA_ONLY | — |
| 2 | `FDown.vn_..._28e4.mp4` | 29.14 s | 3.53 MB | **ANALYZED** | [ref-28e4.md](ref-28e4.md) |
| 3 | `FDown.vn_..._34de.mp4` | 27.21 s | 3.62 MB | METADATA_ONLY | — |
| 4 | `FDown.vn_..._4a8e.mp4` | 27.73 s | 2.88 MB | METADATA_ONLY | — |
| 5 | `FDown.vn_..._50b7.mp4` | 39.68 s | 4.20 MB | **ANALYZED** | [ref-50b7.md](ref-50b7.md) |
| 6 | `FDown.vn_..._6184.mp4` | 29.07 s | 4.35 MB | METADATA_ONLY | — |
| 7 | `FDown.vn_..._7255.mp4` | 37.23 s | 3.09 MB | METADATA_ONLY | — |
| 8 | `FDown.vn_..._7f05.mp4` | 24.83 s | 1.42 MB | METADATA_ONLY | — |
| 9 | `FDown.vn_..._9251.mp4` | 27.57 s | 2.64 MB | METADATA_ONLY | — |
| 10 | `FDown.vn_..._93ac.mp4` | 37.17 s | 2.17 MB | METADATA_ONLY | — |
| 11 | `FDown.vn_..._961c.mp4` | 33.03 s | 6.07 MB | **ANALYZED** | [ref-961c.md](ref-961c.md) |
| 12 | `FDown.vn_..._c592.mp4` | 34.04 s | 4.79 MB | **ANALYZED** | [ref-c592.md](ref-c592.md) |
| 13 | `FDown.vn_..._d29b.mp4` | 24.00 s | 1.73 MB | METADATA_ONLY | — |

Ngày phân tích: **2026-12-04**.

## Phong cách chung rút ra từ 4 video đã đọc

1. Nền đen gần tuyệt đối, sàn là **đường kẻ mỏng** phát sáng, có phản chiếu.
2. Nhân vật silhouette nhỏ, đọc bằng màu + vệt chuyển động.
3. Hiệu ứng phủ 30–50% khung, lõi trắng + quầng màu.
4. Camera kéo xa khi nhân vật bay cao hoặc đòn lớn.
5. Nhịp: burst → nghỉ → burst, không rung liên tục.
6. Bảng màu: trắng → vàng/hồng/tím, tia lạnh làm điểm nhấn.
7. Vệt mờ cực dài (motion smear) khi lao — tạo cảm giác tốc độ (50b7, 28e4).
8. Dấu chém chữ X khổng lồ + vòng ngắm trên mục tiêu (50b7).
9. Silhouette màu sáng rõ trên nền đen, dễ đọc hơn chỉ viền màu.
10. Sàn có vạch chia khoảng cách, đôi khi có bậc thang (28e4, 50b7).

## Cách trích xuất thêm (khi cần phân tích video còn lại)

```bash
# contact sheet 16 khung, 2 giây/khung
ffmpeg -i input.mp4 -vf "fps=1/2,scale=270:-1,tile=4x4" -frames:v 1 sheet.png

# contact sheet dày cho đoạn cao trào (lấy mốc 12s–20s, 0.25s/khung)
ffmpeg -ss 12 -to 20 -i input.mp4 -vf "fps=4,scale=320:-1,tile=5x6" -frames:v 1 dense.png

# tách audio để nghe SFX
ffmpeg -i input.mp4 -vn -acodec pcm_s16le audio.wav
```

## Trạng thái triển khai

Xem [backlog.md](backlog.md) — các mục DONE đã nằm trong bản chơi hiện tại.


## 3 video bổ sung (chỉ tham thảo UI/nút)

| File | Metadata | Báo cáo |
|---|---|---|
| `YTSave...Ultra-Battle...mp4` | 1280×720, 30fps, 173.75s | [ref-ui-3video.md](ref-ui-3video.md) |
| `YTSave...Shadow...mp4` | 1280×720, 60fps, 16.18s | [ref-ui-3video.md](ref-ui-3video.md) |
| `YTSave...Vergil...mp4` | 1280×720, 60fps, 22.48s | [ref-ui-3video.md](ref-ui-3video.md) |
