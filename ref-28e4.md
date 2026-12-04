# Báo cáo video tham chiếu — 28e4

## Metadata

| Trường | Giá trị |
|---|---|
| File | `FDown.vn_Tai_video_Facebook_720p (HD)_28e4.mp4` |
| Định dạng | MP4 / H.264 + AAC |
| Độ phân giải | 720 × 1280, 30 fps |
| Thời lượng | 29.14 s |
| Dung lượng | 3.53 MB |
| Âm thanh | Có track AAC — **chưa nghe** |
| Phương pháp | `ffprobe` + contact sheet 16 khung, 2 s/khung |
| Ngày phân tích | 2026-12-04 |

## Tóm tắt

- Nền đen, sàn mỏng có **vạch chia khoảng cách** — khác với sàn trơn ở 961c/c592.
- Nhân vật màu **vàng** và **tím/trắng**, silhouette rõ, đôi khi có cánh/tóc dài.
- Đòn thường tạo **vệt trắng cực dài** theo chiều ngang (smear) — cảm giác tốc độ lớn.
- Va chạm luôn có **vòng tròn đồng tâm** + tia tua xung quanh.
- Có đĩa xoay (buzzsaw) bay ngang sàn.
- Khi nhân vật lơ lửng có vệt sáng dọc (beam) ngắn.
- Có cấu trúc bậc thang/sàn cao hơn ở giữa video.
- Một số khung gần như trống → nhịp nghỉ giữa các đòn lớn.

## Timeline

| Thời điểm | Điều thấy được | Nhóm | Độ tin cậy |
|---|---|---|---|
| 0:00 | Sàn có vạch chia, 4 silhouette tím/vàng | Level | OBSERVED |
| 0:02 | Nhân vật tím bị văng, vòng tròn xung quanh | Combat | OBSERVED |
| 0:04 | Nhân vật đứng trong vòng tròn xanh lá | VFX | OBSERVED |
| 0:06 | Nhiều silhouette bay qua, sàn vạch chia | Movement | OBSERVED |
| 0:08 | Vệt trắng dài + cụm tia | VFX | OBSERVED |
| 0:10 | Đĩa xoay trắng bay ngang | VFX | OBSERVED |
| 0:12 | Vòng xung kích + tia tua | VFX | OBSERVED |
| 0:14 | Vệt chéo trắng cắt khung | VFX | OBSERVED |
| 0:16 | Khung gần trống | Nhịp | OBSERVED |
| 0:18 | Vệt trắng + tia tua, nhân vật vàng | VFX | OBSERVED |
| 0:20 | Sàn cao thêm một bậc, nhân vật đứng trên | Level | OBSERVED |
| 0:22 | Nhiều tia sáng nhỏ rơi | VFX | OBSERVED |
| 0:24 | Vệt mờ tím dài | Movement | OBSERVED |
| 0:26 | Hai silhouette đối diện | Combat | OBSERVED |
| 0:28 | Hạt sáng rơi rải rác | VFX | OBSERVED |

## VFX & chuyển hoá

- Vạch chia sàn → thêm vào `drawFloor` cho map storm/abyss để người chơi ước lượng khoảng cách.
- Vệt mờ dài → `speedline` đã thêm.
- Đĩa xoay → có thể thêm effect mới (`projectiles/energy-disc` theo catalog) — TODO.
- Vòng + tia tua → `FX.hit` đã có ring + spark.

### Đối chiếu pixelfx (ID có thật)
`projectiles/energy-disc`, `impacts/hit-spark`, `melee/spin-slash`.

## UNKNOWN
- Âm thanh, luật, UI, số người — không có dữ liệu.
