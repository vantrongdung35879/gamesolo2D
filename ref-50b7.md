# Báo cáo video tham chiếu — 50b7

## Metadata

| Trường | Giá trị |
|---|---|
| File | `FDown.vn_Tai_video_Facebook_720p (HD)_50b7.mp4` |
| Định dạng | MP4 / H.264 + AAC |
| Độ phân giải | 720 × 1280, 30 fps |
| Thời lượng | 39.68 s |
| Dung lượng | 4.20 MB |
| Âm thanh | Có track AAC — **chưa nghe** |
| Phương pháp | `ffprobe` + contact sheet 20 khung, 2 s/khung |
| Ngày phân tích | 2026-12-04 |

> Video có watermark tựa đề của chính game nguồn — **không dùng lại tên/logo/nhân vật**.

## Tóm tắt

- Nhân vật là silhouette **màu sáng rõ** (xanh dương, hồng, đỏ, vàng, xanh lá) trên nền đen — dễ đọc hơn hẳn kiểu chỉ viền màu.
- Có **vệt mờ dài (motion smear)** khi lao tới — tạo cảm giác tốc độ cực mạnh.
- Xuất hiện **vệt chém chữ X khổng lồ** màu đỏ/hồng phủ một phần khung.
- Có **vòng ngắm / targeting reticle** (vòng tròn đồng tâm + dấu chéo) quanh mục tiêu.
- Cấu trúc nền có **2 tầng sàn** ở một số khung — trận đấu không chỉ là một đường kẻ.
- Hiệu ứng xoay dạng đĩa cưa, cột sáng, vòng xung kích.
- Nhịp đánh nhanh, nhiều đòn liên tiếp, camera giữ cố định phần lớn thời gian.

## Timeline

| Thời điểm | Điều thấy được | Nhóm | Độ tin cậy |
|---|---|---|---|
| 0:00 | Màn hình tiêu đề trắng trên nền đen | UI | OBSERVED |
| 0:02 | Hai silhouette xanh/hồng trên sàn, vệt mờ ngang | Movement | OBSERVED |
| 0:04 | Vệt chém ngang + nhân vật lao qua | Combat | OBSERVED |
| 0:06 | Vệt chém **chữ X** màu đỏ/hồng, cực lớn | VFX | OBSERVED |
| 0:08 | Nhiều silhouette xếp hàng, xung đột cận chiến | Combat | OBSERVED |
| 0:10 | Cột sáng xanh, mảnh vỡ | VFX | OBSERVED |
| 0:12 | Đĩa xoay / vòng cung quanh nhân vật | VFX | OBSERVED |
| 0:14 | 3 silhouette trên cùng một sàn, bụi | Combat | OBSERVED |
| 0:16 | Nhiều nhân vật dồn ở giữa, sàn 2 tầng | Level | OBSERVED |
| 0:18 | Vệt mờ xanh dài ngang khung | Movement | OBSERVED |
| 0:20 | Vệt chém cong + tia lửa | VFX | OBSERVED |
| 0:22 | Vòng tròn xung kích lớn | VFX | OBSERVED |
| 0:24 | **Vòng ngắm** (reticle) quanh mục tiêu | UI/VFX | OBSERVED |
| 0:26 | Cột sáng hẹp xuyên màn hình | VFX | OBSERVED |
| 0:28 | Vệt chém + hạt sáng | VFX | OBSERVED |
| 0:30 | Vòng đỏ đồng tâm lớn (targeting) | UI/VFX | OBSERVED |
| 0:32–0:38 | Nhiều silhouette màu, sàn 2 tầng, kết thúc | Combat | OBSERVED |

## Animation / VFX rút ra

- **Motion smear**: khi dash, vẽ 3–5 vệt ngang mờ phía sau (đã thêm `speedline`).
- **X-slash**: dấu chéo trắng/phủ màu cho đòn nặng (đã thêm `FX.xslash`).
- **Reticle**: vòng ngắm trên mục tiêu bị đòn lớn (đã thêm `FX.reticle`).
- **Silhouette màu**: thân có nền tối nhưng viền + lõi nguyên tố sáng → đọc tốt trên nền đen (đã thêm lõi ngực phát sáng).

### Đối chiếu pixelfx (ID có thật trong catalog)
`melee/double-slash`, `impacts/crit-hit`, `explosions/plasma-explosion`, `ui/crit-number`.

## Chuyển hoá vào Hustle Arena

1. 36 nhân vật chia 6 màu nguyên tố, silhouette có lõi sáng + áo choàng.
2. X-slash + reticle cho đòn ≥58 sát thương và tuyệt kỹ.
3. Speedline khi lướt, mảnh vỡ nảy sàn.
4. Demo tự diễn chiêu để người chơi thấy ngay.

## UNKNOWN
- Âm thanh, luật thắng/thua, số người — không đủ dữ liệu.
