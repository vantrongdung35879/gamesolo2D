# Báo cáo UI — 3 video mới (chỉ tham thảo nút/HUD)

Ngày phân tích: 2026-12-04. Phương pháp: `ffprobe` + contact sheet (`ffmpeg -vf fps=...,tile`).
**Chỉ lấy nguyên tắc giao diện/nút; không sao chép nhân vật, logo, icon bản quyền.**

| Video | Metadata | Quan sát UI (OBSERVED) |
|---|---|---|
| `...XKCXOi...Ultra-Battle...mp4` | 1280×720, 30fps, 173.75s, 19.1MB | HUD trên: thanh máu **chia đoạn**, avatar + tên, đồng hồ giữa. Joystick tròn mờ bên trái. Cụm nút tròn mờ bên phải, có icon, viền mỏng. Màn chọn nhân vật: lưới card có ảnh + tên + nút READY màu đỏ. Nút có trạng thái sáng khi sẵn sàng. |
| `...dRWTRAJMajk_Shadow...mp4` | 1280×720, 60fps, 16.18s, 5.7MB | HUD kiểu đối kháng cổ điển: thanh máu ngang, khung avatar hình thoi, bộ đếm combo lớn ("17 hits"). Hiệu ứng đòn che khung nhưng HUD vẫn đọc được vì nằm rìa. |
| `...W2Jw4Q-sbOg_BNO-Vergil...mp4` | 1280×720, 60fps, 22.48s, 7.7MB | Ít HUD, tập trung vào vệt sáng xanh, vòng xoáy, dấu chéo. Bài học: hiệu ứng có màu nhận diện riêng cho từng đòn. |

## Nguyên tắc áp dụng vào Hustle Arena

1. Nút tròn mờ + viền mỏng phát sáng → giữ, thêm icon riêng cho từng nút.
2. Mỗi nút có **nhịp hoạt ảnh riêng**: vòng xoay (S1/S2/ULT), vòng thở (S3/ĐÁNH/ĐỠ), nảy (NHẢY), xoay nhanh (LƯỚT), chớp (COMBO).
3. Nhấn nút → vệt ripple từ điểm chạm + icon phóng to.
4. Nhãn tiếng Việt ngay trong nút (`ĐÁNH`, `ĐỠ`, `NHẢY`, `LƯỚT`, `Tuyệt kỹ`, `Liên hoàn`, tên chiêu).
5. Màu viền nút theo nguyên tố nhân vật (`--skill`), hiệu ứng X-slash cũng theo màu đó.
6. Thanh máu chia đoạn; avatar có khung phát sáng theo màu đội.
7. Menu: icon riêng + hiệu ứng lướt sáng + mũi tên dịch chuyển.

## Không lấy
- Nhân vật, tạo hình, vũ khí, logo, văn bản bản quyền, font.


## Xem kỹ thêm (full-resolution frames)

Khung 0:12 cho thấy rõ: nút là **nhãn + phím tắt** (`普通攻击 A`, `技能1 SA1`, `技能2 SA2`, `护盾 AS`) nằm giữa dưới, trong khi **ULT / SA1 / SA2** là các vòng tròn mờ lớn có viền gạch đứt ở góc phải. Joystick là vòng tròn tối có vòng lặp bên trong. Góc trái có bảng toggle (vô hạn CD/SP, hitbox...).

Khung 2:30 (character select) cho thấy menu góc chéo (chamfer), chữ song ngữ, nút tròn icon ở góc phải dưới.

Áp dụng:
- Giữ cụm nút tròn + viền gạch đứt như video, thêm icon hoạt ảnh bên trong.
- Thanh phím giữa dưới có nhãn + phím tắt (đã có).
- Bảng toggle chế độ thử nghiệm (đã thêm: CD ∞, Hồi máu, Dummy đỡ...).
- Menu góc chéo/chữ rõ: đang dùng bo góc hiện đại + icon nhấp nhô.
