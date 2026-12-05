# Hustle Arena

Game đối kháng 2D chạy trên web (Canvas 2D), không cần build, không cần dependency, không cần server để chơi.

```bash
# cách 1: mở trực tiếp
start index.html

# cách 2: server tĩnh
python -m http.server 8123
# http://127.0.0.1:8123/
```

## Nội dung

- **36 đấu sĩ** = 6 archetype × 6 nguyên tố. Mỗi archetype (Kiếm / Quyền / Song Đao / Cung / Pháp / Liêm) có khung chiêu riêng; mỗi nguyên tố (Lôi / Hỏa / Băng / Phong / Huyết / Quang) đổi màu, chỉ số và cơ chế:
  - Lôi: hồi chiêu nhanh hơn
  - Hỏa: cháy theo thời gian
  - Băng: làm chậm
  - Phong: đẩy xa + thêm 1 lần lướt trên không
  - Huyết: hút máu
  - Quang: hồi máu nhẹ khi đánh trúng
- **6 đấu trường**: Sân Thượng Đêm, Đền Cổ, Lò Rèn, Hư Không, Đỉnh Bão, Vực Thẳm.
- **Chiêu 4 hướng**: mỗi chiêu có biến thể `· / ↑ / ↓ / →`, tuyệt kỹ có 3. Giữ hướng rồi bấm chiêu; nhãn nút đổi theo hướng đang giữ. Tổng **432 biến thể chiêu + 108 tuyệt kỹ**.
- **Màn vào sân**: hai đấu sĩ xuất hiện từ hai bên, có tên + VS trước khi FIGHT.
- **Nút có hiệu ứng riêng**: mỗi nút có icon động (vòng xoay + chấm quỹ đạo), nhãn tiếng Việt, hoạt ảnh riêng (xoay/thở/nảy/chớp), **ripple + vòng sáng + nháy sáng khi chạm**, viền theo màu nguyên tố. Menu có icon lướt sáng.
- **Chỉnh vị trí nút**: nút ⊞ trong trận hoặc Cài đặt → kéo thả từng nút/joystick, bấm XONG để lưu, ĐẶT LẠI về mặc định. Có thêm thanh trượt cỡ nút và độ rõ nút.
- **Bảng thử nghiệm** (chế độ Luyện tập): Năng lượng ∞, CD ∞, Hồi máu, Đẩy địch, Dummy đỡ, Hitbox, Reset.
- **Chuỗi đánh thường 5 nhịp** (học từ MUGEN): bấm `J` liên tục → Chích → Chéo → Cùi chỏ → Đá xoay → Kết liễu, mỗi nhịp động tác/sát thương/knockback riêng. Có thanh **CHUỖI 1–5** trên màn hình; trượt hoặc quá 1.1s thì về nhịp 1.
- **Liên kết chiêu (cancel)**: đòn nào trúng thì trong khung recovery có thể huỷ sang chiêu khác (S1→S2→S3→ULT→COMBO). Mỗi lần nối hiện `CHAIN xN` và cộng 4 năng lượng.
- **Phản ứng cơ thể**: nhân vật giật người, ép dập (squash & stretch) khi trúng/đỡ/đáp xuống; idle có nhịp thở và dời trọng tâm.
- **Combo cinematic**: nút **COMBO** (phím `O`) — 6 đòn liên hoàn, mỗi đòn tăng hiệu ứng,slow-motion và chữ "COMBO FINISH". Tốn 40 năng lượng, hồi 8s.
- **Chế độ**: Đấu với máy (3 độ khó), 2 người cùng máy, Luyện tập, **Xem chiêu (Demo)** — máy tự diễn 22 lượt, có tên chiêu hiện trên màn hình.
- **Lướt áp sát**: lướt luôn đi theo hướng cần điều khiển hoặc về phía địch, và có thể cancel từ đòn đã trúng. Nút cảm ứng hiện mặc định trên mọi thiết bị (có thể ẩn trong Cài đặt). Nút `?` trong trận mở hướng dẫn.
- **Hiệu ứng**: vệt chém lưỡi liềm, dấu X, vòng ngắm, burst lõi trắng, mảnh vỡ nảy sàn, hào quang nguyên tố, vệt mờ khi lướt, hit-stop, rung màn hình, slow-mo KO, phản chiếu sàn.
- **Âm thanh**: SFX + BGM tổng hợp WebAudio, không cần file.

## Điều khiển

| Hành động | P1 | P2 (cùng máy) |
|---|---|---|
| Di chuyển | A / D | ← / → |
| Nhảy | W | ↑ |
| Đỡ / hướng xuống | S | ↓ |
| Đánh thường (chuỗi 5 nhịp) | J (bấm liên tục) | 1 |
| Chiêu 1 / 2 / 3 | K / L / I | 2 / 3 / 4 |
| Tuyệt kỹ | U | 5 |
| Combo 6 đòn | O | — |
| Lướt | Shift | 0 |
| Tạm dừng / thoát | Esc / ✕ | Esc / ✕ |
| Hitbox, reset (luyện) | H, R | H, R |

Mobile: joystick trái, ĐỠ/NHẢY/LƯỚT bên trái, ĐÁNH + 3 chiêu + ULT bên phải. Thanh phím hiện trên desktop để dễ tìm chiêu; có thể ẩn nút cảm ứng trong Cài đặt.

## Cấu trúc

```
index.html   style.css
data.js      fighter.js   vfx.js   audio.js
ai.js        game.js      app.js
video-index.md   ref-*.md   backlog.md   THIRD_PARTY_NOTICES.md
```

**Tất cả file nằm cùng thư mục với `index.html`, không có thư mục con game.**
(`.workbuddy-ai` là dữ liệu hệ thống của WorkBuddy, không phải file game.)

Thêm nhân vật: thêm archetype hoặc nguyên tố trong `data.js` → tự sinh thêm nhân vật.

## Trạng thái trung thực

- Offline, đấu máy, 2 người cùng máy, luyện tập, demo: **chạy được**.
- Phòng online / server authoritative: **chưa có backend**. Nút "Phòng online" chỉ mở ghi chú.
- pixelfx: đã đọc catalog, **chưa vendor** (TS/ESM cần bundler). Effect tự viết, xem `THIRD_PARTY_NOTICES.md`.
- FPS: đo 32 fps trong Chromium headless ở 390×844@2x; chưa đo trên điện thoại thật.
