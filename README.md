# Hustle Arena

Game đối kháng 2D chạy trên web (Canvas 2D), không cần build, không cần dependency, không cần server để chơi.

```bash
# cách 1: mở trực tiếp
start index.html

# cách 2: server tĩnh
python -m http.server 8123
# http://127.0.0.1:8123/
```

## Nội dung (cập nhật 2026-12-06)

- **48 đấu sĩ**: 36 đấu sĩ gốc (6 archetype × 6 nguyên tố) + **12 đấu sĩ thiết kế riêng** (Sơn Vệ, Địa Nha, Hải Vũ, Lam Triều, Dạ Ảnh, Hắc Vũ, Vọng Tinh, Nghịch Không, Thanh Mộc, Linh Thú, Bạch Thiết, Cơ Giáp).
- **12 nguyên tố**: Lôi, Hỏa, Băng, Phong, Huyết, Quang + Thổ, Thủy, Ảnh, Hư Không, Mộc, Kim. Mỗi hệ có cơ chế và màu riêng.
- **12 lựa chọn vũ khí** (gồm Không dùng), **12 đấu trường** có bục đứng cao, 3 skill + ULT + combo cho mỗi đấu sĩ.
- **Mini game bàn cờ**: Cờ tướng (đủ luật), Cờ vua (nhập thành, ăn qua đường, phong quân), Cờ lật — chơi với máy, 2 người cùng máy, hoặc online 1v1.
- **Pixelfx**: 25 effect thật từ `patch-gg/pixelfx` v0.3.1, bundle IIFE 189 KB, adapter `HA.PFX`, fallback an toàn.

## Nội dung chi tiết

- **36 đấu sĩ nền** = 6 archetype × 6 nguyên tố (cộng 12 đấu sĩ thiết kế riêng nữa, tổng 48). Mỗi archetype (Kiếm / Quyền / Song Đao / Cung / Pháp / Liêm) có khung chiêu riêng; mỗi nguyên tố (Lôi / Hỏa / Băng / Phong / Huyết / Quang) đổi màu, chỉ số và cơ chế:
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

## Nhân vật & hình ảnh (bản 2D vector sprite)

12 đấu sĩ mới là thiết kế riêng (role, stats, kit, mechanic), không phải bản sao đổi màu. Cơ chế nguyên tố mới:
Thổ giảm knockback nhận, Thủy kéo mục tiêu, Ảnh có khung vô hình khi lướt, Hư Không kéo mạnh, Mộc hồi máu nhỏ mỗi hit, Kim giảm sát thương nhận và rộng cửa sổ parry.
- Renderer nhiều lớp thay cho người que: đầu có mũ giáp/visior, tóc theo archetype, cổ, thân có eo→vai, giáp ngực chữ V, áo khoác/vạt, đai lưng, giáp vai, găng, giáp gối, giày; vũ khí gắn đúng tay.
- 6 archetype khác silhouette: Kiếm (áo dài, kiếm dài), Quyền (vai rộng, găng lớn), Song Đao (thon, 2 lưỡi), Cung (mũ trùm, cung), Pháp (áo choàng, trượng có lõi sáng), Liêm (áo choàng dài, lưỡi hái).
- Màu nguyên tố nằm ở viền giáp, lõi ngực, visor và hạt hào quang — không chỉ đổi màu áo.
- Phản chiếu dưới sàn dùng silhouette rút gọn để không giảm FPS.

## Luật trận
- Mặc định **Best of 3** (thắng 2 hiệp). Đổi 1/3/5 hiệp trong Cài đặt → Luật trận.
- Có ROUND intro, K.O., chuyển hiệp, chấm thắng dưới thanh máu, tỉ số ở màn kết quả.
- HUD: thanh máu có vệt đỏ trễ để đọc sát thương vừa mất, thanh năng lượng, đồng hồ, round, BEST OF.
- Training không đếm giờ và tự hồi hiệp khi KO.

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
| Chụp / vật | G (hoặc giữ ĐỠ + ĐÁNH) | — |
| Kỹ thuật (↓ ↘ → + chiêu) | phím chiêu | — |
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
- Phòng online / server authoritative: **có backend** trong `server.js` (Node core, không dependency). Chạy local bằng `node server.js`; Internet cần deploy WSS riêng (xem mục Online).
- pixelfx: đã đọc catalog, **chưa vendor** (TS/ESM cần bundler). Effect tự viết, xem `THIRD_PARTY_NOTICES.md`.
- FPS: đo 32 fps trong Chromium headless ở 390×844@2x; chưa đo trên điện thoại thật.
## Vũ khí bổ trợ (12 lựa chọn)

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
| war_hammer | Chiến chùy | DMG +22% / tốc -14%, hồi +16% | Quyền |
| chakram | Song luân | tốc đạn +15% / cận chiến -5% | Cung |
| chain_blade | Xích kiếm | tầm +25% / hồi +12% | Liêm |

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

## Pixelfx

```bash
npm run build:pfx      # clone patch-gg/pixelfx, bundle 25 effect -> pixelfx-runtime.js
```
Bundle đã có sẵn trong repo; người chơi không cần chạy lệnh này. Nạp `pixelfx-runtime.js` rồi `pixelfx.js` sau `vfx.js`. Tắt bằng `?pfx=0`. Adapter `HA.PFX` chỉ spawn effect từ hit/block/parry/ULT đã được combat xác nhận; low quality tự động bỏ qua. Fallback: nếu bundle lỗi, `HA.PFX.ready=false` và game vẫn chạy với VFX cũ.

Nguồn: `patch-gg/pixelfx` commit `5294518ce7c72e48b6100a744596e0acf57f2826` (12/11/2026), MIT. Xem `THIRD_PARTY_NOTICES.md`.

## Trạng thái kiểm thử (2026-12-06)

| Hạng mục | Kết quả |
|---|---|
| 48 đấu sĩ render, không lỗi console | PASS |
| 12 đấu sĩ mới chạy đủ S1/S2/S3/ULT/attack/throw | PASS |
| 12 nguyên tố + filter roster 13 chip | PASS |
| 12 vũ khí, preview = runtime, model riêng | PASS |
| Pixelfx bundle nạp được, 25 ID thật, effect spawn/decay | PASS |
| Chuỗi 6 nhịp, Best of 3, training, rematch 1 RAF | PASS |
| Online 2 client: create/join, hero + weapon sync, HP đồng bộ | PASS |
| Online: token không lộ trong room public | PASS |
| Online: VFX event do server xác nhận, 2 client cùng nhận 6 event, dedupe đúng | PASS |
| Mobile 390×844 / landscape 844×390, 1920×1080 | PASS |
| FPS headless 1440×900: 36 (không đại diện GPU thật) | đo được |
| Online rematch sau KO | BLOCKED — chưa ép KO trong test online |
| Internet WSS | BLOCKED — chưa có endpoint công khai |
| 15 vũ khí như đề xuất | KHÔNG — mới 12 (gồm none); 3 loại còn lại chưa làm |

## Ghi chú
- Ảnh tham chiếu người dùng gửi chỉ dùng để định hướng phong cách (giáp lớp, cape, tóc, vũ khí). Không nhúng asset, không sao chép nhân vật/logo.
- Pixelfx đã bundle (`pixelfx-runtime.js`, 25 effect). VFX cũ `HA.FX` vẫn là nền; `HA.PFX` chỉ thêm lớp pixel-art.
- Nhân vật vẫn là vector sprite dựng bằng Canvas (không phải sprite sheet). Đã có khối, trang phục, giáp, visor; chưa đạt chất lượng sprite vẽ tay của M.U.G.E.N.
- FPS đo trong Chromium headless (software canvas) — số thật trên máy có GPU sẽ cao hơn; chưa đo trên điện thoại thật.


## Bản 2026-12-06 (mở rộng lớn)
- **48 đấu sĩ**: giữ 36 cũ (6 archetype × 6 nguyên tố), thêm đúng 12 đấu sĩ thiết kế riêng: Sơn Vệ, Địa Nha, Hải Vũ, Lam Triều, Dạ Ảnh, Hắc Vũ, Vọng Tinh, Nghịch Không, Thanh Mộc, Linh Thú, Bạch Thiết, Cơ Giáp. Mỗi người có role, bio, sig, 3 skill (4 biến thể) + 1 ULT (3 biến thể) riêng.
- **12 nguyên tố**: thêm Thổ, Thủy, Ảnh, Hư Không, Mộc, Kim. Cơ chế thật: Thổ giảm knockback 35%, Thủy/Hư Không kéo mục tiêu, Ảnh có invuln khi lướt, Mộc hồi 5 máu/đòn trúng, Kim giảm 10% sát thương nhận + rộng parry.
- **12 vũ khí** (gồm none): thêm Chiến chùy, Song luân, Xích kiếm — có model Canvas và modifier riêng.
- **Pixelfx**: bundle `pixelfx-runtime.js` (build từ patch-gg/pixelfx @ 5294518c, MIT), adapter `pixelfx.js`, **25 effect / 11 nhóm** dùng cho hit nặng, block, parry và ULT theo nguyên tố. `HA.FX` cũ vẫn chạy; tắt bằng `?pfx=0`. Bundle 189 KB, nạp bằng `<script>` thường, không cần bundler khi chơi.
- Build lại bundle: `npm run build:pfx` (script `build-pixelfx.mjs` tự clone nguồn và gọi esbuild).

### Test bản này
| Hạng mục | Kết quả |
|---|---|
| 48 nhân vật render, 12 hero chạy đủ S1/S2/S3/ULT/combo/ném | PASS |
| 13 filter chip (Tất cả + 12 hệ), roster `file://` và localhost | PASS |
| Online 2 client dùng hero + vũ khí mới, HP đồng bộ 980→847 (86.4%) | PASS |
| Pixelfx 25 effect load, spawn/decay đúng, `?pfx=0` tắt được | PASS |
| Rematch 10 lần vẫn 1 RAF (48 render/s @1366×768) | PASS |
| Mobile 390×844: 48 card, không tràn ngang | PASS |
| FPS headless 1366×768 DPR1 | 43 |
| VFX Lab / preview 244 effect | TODO |
| Pixelfx theo event online (server authoritative) | TODO — hiện chỉ offline |
| Internet WSS | BLOCKED — chưa có endpoint |

## Chưa hoàn thành
- Không phải sprite sheet vẽ tay: 48 nhân vật vẫn dùng renderer vector Canvas nhiều lớp. 12 hero mới có kit/silhouette riêng nhưng dùng chung 6 preset animation archetype.
- Chưa đạt 15 vũ khí (mới 12) và chưa có VFX Lab 21 nhóm.
- Chưa có public WSS; cần deploy `server.js` và cấu hình `?ws=wss://DOMAIN/ws`.
- Một số SFX nguyên tố mới dùng lại màu/âm hiện có; chưa tách riêng 6 timbre mới.


## Bản HY4 Flash — VFX Director, 12 sân, VFX Lab

- **VFX Director (`vfx-director.js`)**: mọi hiệu ứng đều đi qua `HA.VFX.emit(event)`. Event có `eventId/type/severity/moveId/element/weapon/x/y/facing/seed/confirmed`; director chống spawn trùng, giới hạn ngân sách theo chất lượng (Low 4 / Med 10 / High 18 Pixelfx), ưu tiên parry/ULT > heavy > projectile > light. Đánh nhẹ chỉ vài tia + ring nhỏ; X-slash/reticle chỉ cho finisher; ULT chỉ có charge lúc vào active, impact PixelFX chỉ phát khi hit được xác nhận.
- **Không còn chồng HA.FX + HA.PFX cùng một hit**: `applyHit`, `activate`, block, parry và KO đều gọi director. Jitter dùng seed, không `Math.random()` cho vị trí chữ sát thương.
- **Cài đặt → Cường độ hiệu ứng**: Giảm / Tiêu chuẩn / Điện ảnh. Có thể dùng cùng chất lượng VFX Low/Med/High.
- **12 đấu trường**: giữ 6 cũ, thêm Cung Điện Thủy Tinh, Rừng Trúc Nguyệt, Thánh Đường Băng, Thành Phố Neon, Đài Thiên Văn, Phế Tích Thiên Không. Mỗi sân có theme riêng (4–5 lớp: sky, parallax, mid, sàn, ambient), hoa văn sàn riêng và thumbnail preview riêng.
- **VFX Lab**: nút trong thanh Training, preview effect ID thật từ bundle Pixelfx, đổi scale/flip/nền, có anchor, tự dừng RAF khi đóng.

### Test HY4 Flash
| Hạng mục | Kết quả |
|---|---|
| Syntax全 bộ JS, load không console error | PASS |
| 48 đấu sĩ / 12 nguyên tố / 12 vũ khí / 12 sân | PASS |
| VFX Director: light 5 particle, ULT active không impact, hit confirm mới impact | PASS |
| VFX Lab mở/play/stop, hiện đúng ID `melee/sword-slash` | PASS |
| Best of 3, rematch 5 lần vẫn 1 RAF | PASS |
| Mobile 390×844 không tràn, controls hiện | PASS |
| FPS headless 1366×768 DPR1: rooftop 40, crystal 37, neon 43, ruins 44 | đo được |
| `npm run build:pfx` tái lập bundle | PASS |
| Online rematch sau KO / Internet WSS | BLOCKED (chưa endpoint) |


## Online VFX event (server-authoritative)
- Server phát `eventId` tăng dần trong mỗi trận kèm `type/moveId/element/weapon/x/y/facing/severity/seed/dmg`, gửi đúng một lần trong snapshot (`ev: r.events.splice(0)`).
- Client `online.js` **không còn tự đoán hit từ snapshot lặp** (bỏ `HA.FX.hit` khi HP giảm); chỉ gọi `HA.VFX.emit` khi nhận event mới, có dedupe theo `eventId`.
- Đã test: 2 client nhận cùng 6 event, HP khớp 1213/857, phát lại cùng `eventId` thì director không spawn thêm.


## Bàn cờ (minigame) — `board.js` / `board-ui.js` / `board-online.js`

| Môn | Luật đã chơi đủ |
|---|---|
| **Cờ tướng** (9×10) | Tướng/将 (cung, phi tướng), Sĩ/仕 (cung), Tượng/相 (mắt tượng, không qua sông), Mã/傌 (chân mã), Xe/俥, Pháo/砲 (bắt qua đúng 1 quân chắn), Tốt/卒 (qua sông được đi ngang, không lùi), chiếu/hết nước |
| **Cờ vua** (8×8) | Nước đủ quân, nhập thành (kiểm tra ô đang bị tấn công), ăn tốt qua đường, phong quân, chiếu/hết nước/hòa 50 nước |
| **Cờ lật** (8×8) | Đặt quân, lật dây quân 8 hướng, bỏ lượt khi không đi được, kết thúc khi hết ô hoặc hết nước, tính điểm quân + góc |

- AI: minimax alpha-beta, depth 1 / 2 / 3 theo độ khó; cờ lật chấm điểm có trọng số góc bàn.
- Hiệu ứng: **ăn quân** (vỡ hạt + nhãn), **lật quân** (xoay 0.3s + nhãn "LẬT n"), **phong quân** (vòng sáng + nhãn), **nhập thành** (vua và xe trượt có easing + nhãn), **chiếu** (nhãn CHIẾU), **thắng/thua** (biểu ngữ + pháo giấy).
- Online 1v1: server-authoritative (`bCreate` / `bJoin` / `bMove` / `bNew`), server tự kiểm tra luật bằng chính `board.js`; client chỉ gửi tọa độ, không tự tính kết quả.

## Bục đứng cao trên sân
Mỗi sân có 3 bục (2 bên + 1 trung tâm cao hơn). Nhân vật đáp trên bục, chạm biên thì rơi; nhấn **↓ + nhảy** để rơi xuống. Server mô phỏng đúng cùng bộ `fighter.js` nên online không lệch.

## Movelist & frame data
- Màn chọn đấu sĩ có nút **XEM MOVELIST & FRAME DATA**: liệt kê từng biến thể với startup/active/recovery, sát thương, tầm, hitstun, blockstun, cost, cooldown, và các cờ đặc biệt (nây/hất đất/giáp/bất tử/hút máu/thiêu đốt/làm chậm).
- Chế độ **Training** hiện panel frame data cập nhật theo từng khung hình: tên đòn, loại, frame hiện tại, pha STARTUP/ACTIVE/RECOVERY, sát thương, tầm, hitstun, blockstun, cost và lịch sử input.
