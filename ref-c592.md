# Báo cáo video tham chiếu — c592

## Metadata

| Trường | Giá trị |
|---|---|
| File | `FDown.vn_Tai_video_Facebook_720p (HD)_c592.mp4` |
| Định dạng | MP4 / H.264 + AAC |
| Độ phân giải | 720 × 1280 (dọc 9:16) |
| FPS | 30 |
| Thời lượng | 34.04 s |
| Dung lượng | 4.79 MB |
| Âm thanh | Có track AAC — **chưa nghe/tách** |
| Phương pháp đọc | `ffprobe` + contact sheet 16 khung, 2 s/khung |
| Ngày phân tích | 2026-12-04 |

> Phân tích qua contact sheet. Mốc thời gian gần đúng ±1 s. Không kết luận về âm thanh.

## Tóm tắt

- Cùng ngôn ngữ hình ảnh với video 961c: nền đen, sàn mỏng, silhouette nhỏ, hiệu ứng khổng lồ.
- Khác biệt rõ: có **sinh vật nhiều cánh** (silhouette có cánh) và **phá huỷ môi trường** — bức tường sáng dựng đứng ở 0:14.
- Hiệu ứng dạng **starburst** (sao tua dài) xuất hiện nhiều hơn nổ tròn.
- Có **vệt chém lưỡi liềm bạc/tím** cắt chéo màn hình ở 0:20 — rất giống cảm giác "slash" cần cho game.
- Vòng xung kích đồng tâm lặp lại ở nhiều cảnh.
- Bảng màu: trắng–tím là chủ đạo, chuyển sang vàng gold ở cảnh cuối; điểm nhấn đỏ.
- Có khoảnh khắc khung gần như đen hoàn toàn (0:16) — nhịp nghỉ giữa các đòn lớn.

## Timeline

| Thời điểm | Điều thấy được | Nhóm | Độ tin cậy |
|---|---|---|---|
| 0:00 | Silhouette đứng trên sàn, nền đen | Combat | OBSERVED |
| 0:02 | Nổ trắng–xanh, vòng đồng tâm, mảnh vỡ | VFX | OBSERVED |
| 0:04 | Cụm tinh thể trắng–tím mọc từ sàn, vòng xung kích | VFX | OBSERVED |
| 0:06 | Vệt trắng dài + một "lỗ đen" tròn ở giữa | VFX | OBSERVED |
| 0:08 | Starburst trắng–gold, nhân vật bị hất đi | VFX / knockback | OBSERVED |
| 0:10 | Burst gold + vòng xung kích | VFX | OBSERVED |
| 0:12 | Hai silhouette có cánh, tông tím | Character design | OBSERVED |
| 0:14 | Flash trắng + **bức tường sáng dựng đứng** (phá huỷ môi trường) | VFX / environment | OBSERVED |
| 0:16 | Mảnh vỡ nhỏ rơi, gần như trống | VFX | OBSERVED |
| 0:18 | Nổ trắng–tím + vệt đỏ | VFX | OBSERVED |
| 0:20 | **Vệt chém lưỡi liềm** trắng/tím cắt chéo khung | VFX | OBSERVED |
| 0:22 | Vệt đỏ/tím + tia lửa | VFX | OBSERVED |
| 0:24 | Hiệu ứng nhỏ sát sàn | Combat | OBSERVED |
| 0:26 | Hiệu ứng nhỏ sát sàn | Combat | OBSERVED |
| 0:28 | Vòng tròn tím/trắng lan rộng | VFX | OBSERVED |
| 0:30 | Starburst gold với tua dài | VFX | OBSERVED |

## Animation theo pha

- **Wind-up**: silhouette thu nhỏ, gần như đứng yên; hiệu ứng chưa có.
- **Release**: một vệt mảnh xuất hiện trước, sau đó mới tới burst (0:18 → 0:20).
- **Impact**: starburst + vòng + mảnh vỡ; nhân vật gần như biến mất trong hiệu ứng.
- **Knockback**: silhouette bay ra xa, xoay; camera bám theo.
- **Recovery**: hiệu ứng thu về hạt, khung tối lại (0:16) tạo nhịp nghỉ.

## VFX breakdown

| Thành phần | Quan sát | Chuyển hoá |
|---|---|---|
| Starburst | Tua dài, sắc, tỏa đều | Hạt `spark` vận tốc cao + lõi `flash` |
| Vòng đồng tâm | 2–4 vòng, mờ dần | Nhiều ring lệch pha |
| Lưỡi liềm | Cong, mảnh, có lõi trắng | Arc filled + stroke trắng |
| Tinh thể mọc | Khối đa giác từ sàn | Trường `spikes` |
| Tường sáng | Dải dọc cháy sáng | Trường `pillar` |
| Mảnh vỡ | Đa giác nhỏ, xoay | Hạt `shard` |

### Đối chiếu pixelfx (ID đã xác minh)

- `melee/double-slash`, `melee/spin-slash` — vệt chém chéo.
- `impacts/crit-hit`, `impacts/hit-flash` — khoảnh khắc trúng.
- `explosions/implosion` — hiệu ứng hút vào trước khi nổ.
- `ice/ice-spikes`, `ice/ice-shatter` — tinh thể từ sàn.
- `arcane/star-fall` — starburst.
- `spawn/disintegrate` — tan rã khi hết máu.

## UI/UX

- Không thấy HUD trong khung mẫu → UNKNOWN.
- Nhịp hình ảnh: đòn lớn → khung tối → đòn lớn. Đây là kỹ thuật nhịp điệu đáng bắt chước: **không liên tục bùng nổ**, phải có khoảng lặng.

## Chuyển hoá thành tính năng

1. Nhịp "burst → nghỉ → burst": giới hạn tần suất hiệu ứng lớn, tránh rung liên tục.
2. Trường `spikes` / `pillar` cho chiêu đất và chiêu cột sét.
3. Vòng xung kích nhiều lớp lệch pha cho đòn ultimate.
4. Tan rã (disintegrate) khi KO — hiện dùng slow-motion + flash; có thể thêm sau.

## Chưa thể kết luận

- Số người chơi, chia đội, ready/lock — không thấy trong khung mẫu.
- Cơ chế thắng/thua — không thấy HUD.
- Âm thanh — chưa nghe.
