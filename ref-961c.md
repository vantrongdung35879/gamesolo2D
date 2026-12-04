# Báo cáo video tham chiếu — 961c

## Metadata

| Trường | Giá trị |
|---|---|
| File | `FDown.vn_Tai_video_Facebook_720p (HD)_961c.mp4` |
| Định dạng | MP4 / H.264 + AAC |
| Độ phân giải | 720 × 1280 (dọc 9:16) |
| FPS | 30 |
| Thời lượng | 33.03 s |
| Dung lượng | 6.07 MB |
| Âm thanh | Có track AAC — **chưa nghe/tách**, không kết luận về SFX |
| Phương pháp đọc | `ffprobe` + contact sheet 16 khung, lấy mẫu 2 s/khung (`ffmpeg -vf fps=1/2,tile=4x4`) |
| Ngày phân tích | 2026-12-04 |

> Đây là **phân tích qua contact sheet**, không phải xem phát lại liên tục. Mọi mốc thời gian là gần đúng (±1 s). Không có kết luận nào về âm thanh.

## Tóm tắt

- Đấu trường side-view nền đen tuyệt đối, sàn là **một đường kẻ mỏng** nằm ngang, phía dưới là mặt nước phản chiếu.
- Nhân vật là silhouette rất nhỏ (ước lượng 6–10% chiều cao khung), gần như chỉ đọc được bằng màu và vệt chuyển động.
- Hiệu ứng **áp đảo khung hình**: nổ tròn trắng–vàng, cột sáng dọc, vệt chém hồng, mảnh vỡ, tia lửa.
- Camera **kéo rất xa** khi nhân vật bị hất lên cao hoặc khi có đòn lớn — có khung gần như trống chỉ còn mặt trăng.
- Bảng màu lặp lại: lõi trắng → vàng gold → hồng/magenta → tia xanh lạnh.
- Va chạm luôn kèm **đóng băng ngắn** (hit-stop) rồi mới bung hiệu ứng.
- Có ánh trăng và sao tĩnh làm mốc không gian, giúp camera zoom không bị mất phương hướng.
- Không thấy HUD máu rõ ràng trong các khung mẫu (có thể bị cắt hoặc quá nhỏ) → UNKNOWN.

## Timeline

| Thời điểm | Điều thấy được | Nhóm | Độ tin cậy |
|---|---|---|---|
| 0:00 | Nền đen, trăng tròn, sàn mỏng, phản chiếu nước; một cụm nổ vàng–trắng ở giữa trái | VFX | OBSERVED |
| 0:02 | Vệt ngang đỏ/hồng sát sàn, hai silhouette đứng đối diện | VFX / gameplay | OBSERVED |
| 0:04 | Khung gần như trống, một nhân vật bay cao góc phải trên | Camera / movement | OBSERVED |
| 0:06 | Nổ lớn trắng–vàng phủ giữa khung, mảnh vỡ bắn ra | VFX | OBSERVED |
| 0:08 | Nhân vật lơ lửng cao, cụm hồng–đỏ dưới sàn | Movement / VFX | OBSERVED |
| 0:10 | Cận cảnh trăng, silhouette rơi ở mép trên | Camera | OBSERVED |
| 0:12 | Nổ vàng + hồng che gần hết hai nhân vật | VFX | OBSERVED |
| 0:14 | Hai nhân vật sát nhau, điểm va chạm nhỏ màu đỏ/vàng | Combat | OBSERVED |
| 0:16 | Hai nhân vật bên trái, tia lửa nhỏ, sàn mỏng | Combat | OBSERVED |
| 0:18 | Khung gần trống (chỉ nền + trăng) | Camera | OBSERVED |
| 0:20 | Cột nổ dọc vàng–trắng rất lớn, mảnh vỡ | VFX | OBSERVED |
| 0:22 | Hai nhân vật tách xa, hiệu ứng nhỏ | Combat | OBSERVED |
| 0:24 | Cụm nổ vàng/hồng quanh hai nhân vật | VFX | OBSERVED |
| 0:26 | Nổ + vòng xung kích lan rộng | VFX | OBSERVED |
| 0:28 | Hai nhân vật đứng tách, ánh hồng dưới sàn | Combat | OBSERVED |
| 0:30 | Nổ vàng ở giữa, điểm nhấn hồng | VFX | OBSERVED |

## Animation theo pha

Quan sát được ở các khung rời rạc, nên đây là **mô hình suy ra** (INFERRED) khớp với hình ảnh:

- **Anticipation**: nhân vật thu người, góc chụp gần như không đổi; hiệu ứng chưa xuất hiện.
- **Release**: xuất hiện vệt ngang/dọc rất mảnh, dài, độ tương phản cao (0:02, 0:08).
- **Contact**: khung trắng bùng + vòng xung kích + mảnh vỡ (0:06, 0:20).
- **Follow-through**: nhân vật bị đẩy đi xa, camera zoom out, để lại vệt.
- **Recovery**: nhân vật trở về sàn, hiệu ứng tàn dần thành hạt nhỏ.

Điểm đáng học: **thời gian ngắn, biên độ lớn**. Mỗi pha chỉ 2–6 frame nhưng hiệu ứng phủ 30–50% khung.

## VFX breakdown

| Thành phần | Quan sát | Ghi chú chuyển hoá |
|---|---|---|
| Burst trung tâm | Lõi trắng, quầng vàng, tua tỏa tròn | Dùng gradient cộng sáng + hạt spark |
| Cột sáng dọc | 0:20, cao gần hết khung | Pillar + sét giật |
| Vệt chém | Cong, mảnh, màu hồng | Arc lưỡi liềm có lõi trắng |
| Mảnh vỡ | Đa giác nhỏ bắn ra | Hạt `shard` |
| Vòng xung kích | 2–3 vòng đồng tâm mờ dần | Ring mở rộng |
| Phản chiếu | Hình nhân vật lật dưới sàn | Vẽ lại nhân vật với scale(1,-1), alpha thấp |
| Bụi/tàn | Hạt mờ bay lên | Hạt `smoke` |

### Đối chiếu pixelfx (ID đã xác minh từ `docs/CATALOG.md`)

Các ID dưới đây **có thật trong catalog**, dùng làm tham chiếu ý tưởng — dự án chưa vendor thư viện (xem `backlog.md` mục BLOCKED):

- `melee/sword-slash`, `melee/heavy-cleave`, `melee/scythe-reap` — vệt chém.
- `impacts/hit-spark`, `impacts/impact-frame`, `impacts/crit-hit` — khoảnh khắc va chạm.
- `explosions/big-explosion`, `explosions/nuke` — burst lớn.
- `lightning/lightning-strike`, `lightning/storm-cloud` — cột sét.
- `ui/damage-number`, `ui/combo-counter` — số sát thương, đếm combo.

## UI/UX

- Gần như **không có HUD** trong khung mẫu → UNKNOWN. Có thể HUD nằm ngoài vùng crop hoặc bị ẩn.
- Điểm mạnh: khung hình sạch, không rối, mọi thứ tập trung vào va chạm.
- Bài học: khi hiệu ứng lớn, HUD phải nằm ở rìa và giảm alpha để không tranh chấp.

## Chuyển hoá thành tính năng (đã làm trong Hustle Arena)

1. Sàn mỏng phát sáng + phản chiếu nhân vật (map Sân Thượng Đêm).
2. Vệt chém lưỡi liềm sinh ra đúng lúc hitbox bật.
3. Hit-stop ngắn theo độ nặng, flash trắng, vòng xung kích.
4. Camera zoom out theo khoảng cách và độ cao nhân vật.
5. Nền tối + trăng/sao làm mốc không gian.

## Chưa thể kết luận

- Luật chơi, HP, số đòn, combo — không đủ khung để xác định.
- Âm thanh: chưa nghe, không kết luận.
- FPS thực khi chơi: video 30 fps, không suy ra được tốc độ logic.
