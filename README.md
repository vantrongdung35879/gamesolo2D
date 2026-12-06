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
## Vũ khí bổ trợ (9 lựa chọn)

Chọn trong màn Chọn đấu sĩ, mỗi bên một vũ khí. `Không dùng` là lựa chọn hợp lệ (giữ nguyên chỉ số gốc).

| ID | Vũ khí | Buff / Debuff chính | Hợp nhất |
|---|---|---|---|
| none | Không dùng | không đổi | mọi hệ |
| katana | Trường kiếm | DMG +7%, tầm +8% / hồi +6% | Kiếm |
| twin_blades | Song đoản đao | hồi chiêu -10% / DMG -9%, DEF -4% | Song Đao |
| greatsword | Đại kiếm | DMG +18% / tốc -12%, hồi +12% | Kiếm, Quyền |
| spear | Trường thương | tầm +18%, DMG +5% / tốc -7% | Kiếm, Quyền |
| bow | Cung chiến | tốc đạn +20%, tầm đạn +15% / cận chiến -12%, HP -5% | Cung |
| staff | Pháp trượng | chiêu +14%, hồi năng lượng +6% / đánh thường -8% | Pháp |
| scythe | Lưỡi hái | hút máu +6% / hồi +7%, HP -4% | Liêm |
| gauntlets | Quyền giáp | đánh thường +12%, parry +8% / tầm -18% | Quyền |

- `finalStats(charId, weaponId)` là **một hàm duy nhất** dùng cho preview, offline và server.
- `applyWeapon(fighter, weaponId)` clone move rồi mới scale — không sửa object gốc trong `data.js`.
- Mức tương thích: Rất hợp / Hợp / Trung tính / Không khuyến nghị, kèm lý do và chênh lệch chỉ số trước/sau.

## Online 1v1 (server-authoritative)

```bash
node server.js     # :8787, health /health
npm start
```

### Cấu hình địa chỉ WebSocket
1. `?ws=wss://host/ws` (ưu tiên cao nhất)
2. `window.HA_ONLINE_URL = 'wss://host/ws'`
3. Ô nhập trong bảng Online (lưu `localStorage.ha_online_url`)
4. Localhost/file → `ws://localhost:8787`

Không suy đoán domain từ GitHub Pages. Nếu chưa cấu hình, bảng Online hiện đúng thông báo và ô nhập URL, không tự nối URL bịa.

### Deploy Internet
- GitHub Pages chỉ host frontend tĩnh, **không chạy Node/WebSocket**.
- Deploy `server.js` lên dịch vụ hỗ trợ Node + WebSocket, đặt `PORT` theo môi trường, mở `/health`.
- Lấy domain WSS rồi mở game với `?ws=wss://DOMAIN/ws`.
- Trang HTTPS không nối được `ws://` không mã hoá (trừ localhost).

### Cơ chế
- Server chạy đúng `data.js` + `fighter.js` (vm) → cùng luật startup/active/recovery, hitbox, block/parry, combo scaling, cooldown, energy.
- Action edge xếp hàng buffer 0.6s, tiêu thụ khi nhân vật có thể ra đòn; `mx/my/block` là trạng thái liên tục.
- Token reconnect chỉ gửi riêng trong `joined`, không nằm trong broadcast `room`.
- Rời phòng chủ động thu hồi slot; disconnect giữ slot 30s; host rời thì chuyển host; phòng chỉ xoá khi cả hai slot rời/hết hạn.
- Snapshot 20Hz có pose/move/frame/weapon; client nội suy vị trí.

## Trạng thái kiểm thử (2026-12-05)

| Hạng mục | Kết quả |
|---|---|
| Offline load, 36 đấu sĩ, 6 sân, không lỗi console | PASS |
| Chọn 9 vũ khí, preview = runtime, model đổi theo vũ khí | PASS |
| Chuỗi 6 nhịp riêng 6 archetype | PASS |
| Rematch 10 lần, chỉ 1 RAF (45 render/s headless) | PASS |
| Training không tự KO | PASS |
| Online local: create/join, sai mã, phòng đầy, token không lộ, host rời chuyển host | PASS |
| Online: 2 client đánh nhau, HP đồng bộ, pose đa dạng, weapon sync | PASS |
| Online: action buffer (8 press → nhiều đòn, buffer tối đa 5) | PASS |
| Online: reconnect resume trận | PASS |
| Online mobile 390×844: joystick + nút + gửi action | PASS |
| Online rematch sau KO end-to-end | **BLOCKED** — chưa ép được KO trong thời gian test |
| Internet WSS | **BLOCKED** — chưa có endpoint công khai |
| FPS headless 1366×768@1.5x | 42 (không đại diện GPU thật) |

## Ghi chú
- Ảnh tham chiếu người dùng gửi chỉ dùng để định hướng phong cách (giáp lớp, cape, tóc, vũ khí). Không nhúng asset, không sao chép nhân vật/logo.
- pixelfx vẫn chưa vendor (TS/ESM cần bundler); effect tự viết.
