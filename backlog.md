# Backlog — Hustle Arena

Cập nhật: 2026-12-05 — nâng cấp toàn diện, sửa P0, online 1v1.

## Lần 3 (2026-12-05)
- Sửa RAF nhân đôi khi rematch (session token + cancelAnimationFrame) — đo 46 render/s sau 10 lần rematch, không tăng.
- Sửa tiêu năng lượng/CD khi chiêu bị từ chối — đo energy 100, CD 0 sau attempt thất bại.
- Sửa AI Huyết (`char.element`), reset đầy đủ, slowTimer theo dt, training không tự KO, dọn body class, HUD 20Hz.
- Chuỗi đánh thường 6 nhịp riêng cho 6 archetype, buffer 8 frame, teleport sau lưng ở nhịp 6 — test đủ 6 tên đòn.
- Đồng bộ UI 36 nhân vật / 6 sân; thêm belt/mask; audio tách swing/light/heavy/launcher/teleport/projectile + 6 timbres.
- Online: `server.js`, `online-config.js`, `online.js`, `package.json` (flat). Test 2 client: tạo/join, sai mã, phòng đầy, sync damage, reconnect. Rematch sau KO chưa test. Trạng thái: `TODO` / `IN_PROGRESS` / `DONE` / `BLOCKED` / `REJECTED`.

## Tính năng người dùng yêu cầu (milestone hiện tại)

| ID | Tính năng | Ưu tiên | Độ khó | Phụ thuộc | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|---|---|---|---|
| FEAT-01 | Chọn nhân vật trước khi chơi, **36 đấu sĩ** khác nhau rõ rệt | P0 | L | — | 6 archetype × 6 nguyên tố, lọc theo hệ, chỉ số/chiêu/cơ chế đổi theo nhân vật | **DONE** |
| FEAT-02 | Chọn sân + thêm sân mới | P0 | M | — | 6 sân (thêm Đỉnh Bão, Vực Thẳm), nền/sàn/không khí riêng | **DONE** |
| FEAT-03 | Nút cảm ứng kiểu MOBA (joystick trái, cụm chiêu cung tròn phải) | P0 | M | — | Joystick + ĐÁNH + 3 chiêu + ULT + ĐỠ/NHẢY/LƯỚT, chạm được ở 390×844 | **DONE** |
| FEAT-04 | Chiêu đổi theo hướng (↑/↓/→), gồm cả ULT | P0 | M | FEAT-01 | Mỗi chiêu có ≥3 biến thể, nhãn nút đổi theo hướng đang giữ | **DONE** |
| FEAT-05 | Gói hiệu ứng va chạm | P0 | L | — | Vệt chém, burst, vòng xung kích, sét, mảnh vỡ, số sát thương, rung, flash | **DONE** |
| FEAT-06 | Backend phòng online (WebSocket authoritative) | P1 | XL | — | 2 client vào cùng phòng, khoá lệnh, cùng kết quả | **DONE** (test 2 client; rematch sau KO chưa test) |
| FEAT-07 | Đội hình 1v2/2v2/1v3/custom | P1 | L | FEAT-06 | Server xử lý đúng slot/team, không cho người ngoài gửi lệnh | **TODO** |
| FEAT-08 | Replay + chia sẻ | P2 | L | FEAT-06 | Cùng seed + luật tái tạo đúng trạng thái | **TODO** |
| FEAT-09 | Chế độ Demo tự diễn toàn bộ biến thể chiêu | P0 | S | — | Máy tự chạy 22 lượt, có nhãn tên chiêu trên màn hình | **DONE** |
| FEAT-10 | Chỉ dẫn điều khiển luôn hiện trên desktop | P0 | S | — | Thanh phím A/D/W/S/J/K/L/I/U + gợi ý giữ hướng | **DONE** |

## Từ video tham chiếu

| ID | Tính năng | Nguồn | Ưu tiên | Độ khó | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|---|---|---|---|
| REF-961C-01 | Sàn mỏng phát sáng + phản chiếu nhân vật | 961c 0:00–0:30 | P0 | S | Sàn là đường kẻ, nhân vật có bóng lật dưới sàn | **DONE** |
| REF-961C-02 | Vệt chém lưỡi liềm sinh đúng lúc hitbox bật | 961c 0:02, 0:08 | P0 | S | Mỗi đòn melee sinh 1 arc, hướng theo facing, tàn sau ~0.28 s | **DONE** |
| REF-961C-03 | Hit-stop theo độ nặng | 961c 0:06, 0:20 | P0 | S | Đòn nặng đóng băng lâu hơn, VFX chậm 18% khi freeze | **DONE** |
| REF-961C-04 | Camera zoom out theo khoảng cách/độ cao | 961c 0:04, 0:18 | P0 | S | Zoom 0.62–1.0, không mất nhân vật, có chỉ báo ngoài khung | **DONE** |
| REF-961C-05 | Burst lõi trắng + quầng màu + tia | 961c 0:06, 0:24 | P0 | S | Lõi `flash` + ≥10 spark + 2 ring mỗi va chạm | **DONE** |
| REF-961C-06 | Phá huỷ môi trường (tường/cột đổ) | 961c 0:20 | P2 | M | Vật thể nền phản ứng khi có đòn lớn | TODO |
| REF-961C-07 | Mảnh vỡ nảy trên sàn | 961c 0:06 | P2 | S | Hạt shard có va chạm sàn, tắt sau 1.2 s | TODO |
| REF-C592-01 | Nhiều vòng xung kích lệch pha | c592 0:02, 0:28 | P0 | S | ≥2 ring lệch bán kính/thời gian | **DONE** |
| REF-C592-02 | Trường đất đá / cột sáng | c592 0:04, 0:14 | P1 | M | `spikes`, `pillar`, `rift` vẽ đúng, có sát thương vùng | **DONE** |
| REF-C592-03 | Nhịp burst → nghỉ → burst | c592 0:16 | P1 | S | Giới hạn hạt, shake có trần, hitstop không chồng | **DONE** |
| REF-C592-04 | Slow-motion khi KO | c592 0:30 | P1 | S | slow 0.4 trong 0.6 s rồi về 1.0 | **DONE** |
| REF-C592-05 | Nhân vật có cánh / dạng bay | c592 0:12 | P2 | L | Một nhân vật có dạng bay đổi silhouette | TODO |
| REF-C592-06 | Tan rã khi hết máu | c592 0:30 | P2 | M | Hạt tan rã thay cho ragdoll | TODO |
| REF-50B7-01 | Vệt mờ dài khi lao (motion smear) | 50b7 0:18 | P0 | S | speedline sinh khi |vx|>420 | **DONE** |
| REF-50B7-02 | Vệt chém chữ X cho đòn nặng | 50b7 0:06 | P0 | S | Đòn ≥58 hoặc ult sinh dấu X trắng | **DONE** |
| REF-50B7-03 | Vòng ngắm trên mục tiêu | 50b7 0:24 | P1 | S | Reticle 2 vòng + dấu chéo khi trúng đòn lớn | **DONE** |
| REF-28E4-01 | Vạch chia khoảng cách trên sàn | 28e4 0:00 | P2 | S | Thêm vạch trên sàn map storm/abyss | TODO |
| REF-28E4-02 | Đĩa xoay bay ngang | 28e4 0:10 | P2 | M | Projectile dạng `energy-disc` | TODO |

## pixelfx

| ID | Việc | Trạng thái | Ghi chú |
|---|---|---|---|
| PFX-01 | Đọc README + `docs/CATALOG.md` + `docs/AUTHORING.md` | **DONE** | Catalog ID đã xác minh, dùng trong báo cáo |
| PFX-02 | Vendor module hiệu ứng cần dùng | **BLOCKED** | Repo là TypeScript/ESM; dự án hiện không có bundler. Cần thêm bước build (esbuild/vite) trước khi vendor, nếu không sẽ vỡ pipeline "mở index.html là chạy" |
| PFX-03 | Cài `github:patch-gg/pixelfx` | **BLOCKED** | Cùng lý do PFX-02 |
| PFX-04 | Ghi license/NOTICE | **DONE** | `THIRD_PARTY_NOTICES.md` |
| PFX-05 | Effect tự viết theo kỹ thuật tương đương | **DONE** | Arc, ring, bolt, burst, shard — không copy mã pixelfx |

## Ghi chú kỹ thuật

- Không dùng asset của video tham chiếu. Nhân vật, tên, màu, kỹ năng đều nguyên bản.
- Không dùng Patch Pixel font.
- Toàn bộ hiệu ứng là Canvas 2D + additive blending, không texture ngoài.


## 2026-12-05 (V3) — online thật + vũ khí + đồ họa
- P0 online: URL config đúng (không đoán hostname), token privacy, leave/host transfer, action buffer, server dùng chung data.js+fighter.js.
- Weapon system 9 lựa chọn + finalStats + applyWeapon + UI selector + server sync.
- Art: tóc, giáp ngực, giáp vai, giày, dây lưng, mặt nạ, 6 model vũ khí mới, elemental burst.
- PASS: offline/weapon/6 nhịp/RAF/online 2 client/buffer/reconnect/mobile.
- BLOCKED: rematch sau KO e2e, Internet WSS (chưa deploy).


## 2026-12-06 — renderer 2D + luật trận + command input
- Thay `drawSkeleton` người que bằng renderer nhiều lớp (đầu/visor/mũ, cổ, thân có eo, giáp ngực, áo/vạt, đai, giáp vai, găng, giày, vũ khí theo tay). 6 archetype khác silhouette.
- Thêm **Best of 3** (đổi 1/3/5 trong Cài đặt), chuyển hiệp, chấm thắng, tỉ số cuối trận; HUD có thanh máu trễ, round, BEST OF.
- Thêm **chụp/ném** (G hoặc ĐỠ+ĐÁNH) và **command ↓ ↘ → + chiêu** (biến thể tiến + bonus "KỸ THUẬT").
- Thêm nút **NGẪU NHIÊN** và nhãn phong cách chiến đấu ở màn chọn.
- Đồng bộ nội dung online trong menu/modal/footer với thực tế (đã có server.js).
- Tối ưu: phản chiếu dùng silhouette rút gọn; giảm số path mỗi chi.
- PASS: 6 archetype render, chuỗi 6 nhịp, ném, QCF, best-of-3, training, rematch 1 RAF, online 2 client HP sync, mobile 390.
- BLOCKED: online rematch sau KO, Internet WSS.


## 2026-12-06 (mở rộng 48 nhân vật)
- DONE: 6 nguyên tố mới + cơ chế (kbResist/pull/invulnDash/healOnHit/defMul/parryBonus) trong fighter.js; 12 hero có kit riêng trong data.js; 3 vũ khí mới + model.
- DONE: bundle Pixelfx 25 effect / 11 nhóm, adapter HA.PFX, hook hit/block/parry/ULT, fallback khi thiếu bundle.
- DONE: filter 12 hệ, hero đưa lên đầu roster, panel cuộn được, thẻ nhỏ hơn.
- PASS render 48, 12 hero skills, online 2 client (hero + weapon), file://, rematch 1 RAF, mobile 390.
- TODO: VFX Lab 21 category, Pixelfx theo event online, 3 vũ khí còn lại, sprite atlas thay vector.
- BLOCKED: Internet WSS (chưa deploy endpoint).


## 2026-12-06 19:25 — Mốc 1-5 (48 đấu sĩ, 12 hệ, Pixelfx)

### Đã làm
- `data.js`: thêm 6 nguyên tố (Thổ/Thủy/Ảnh/Hư Không/Mộc/Kim) **sau** vòng sinh 36 nhân vật để không tạo 72 bản combo giả. Thêm đúng 12 đấu sĩ thiết kế riêng, mỗi người 3 skill × 4 hướng + ULT × 3 hướng, role/bio/sig riêng; đưa họ lên đầu ROSTER.
- `fighter.js`: cơ chế hệ mới (knockback resist, kéo, hồi máu mỗi hit, giảm damage nhận, parry rộng, invuln khi lướt); model cho chiến chùy, song luân, xích kiếm, vuốt thú.
- `pixelfx-runtime.js` (189 KB) + `pixelfx.js` adapter + `build-pixelfx.mjs` script build. 25 effect ID thật từ patch-gg/pixelfx @5294518c. Hook tại hit/block/parry/ULT; `?pfx=0` tắt; fallback no-op.
- `index.html`: 48 đấu sĩ / 12 hệ / 12 vũ khí. Panel roster cuộn được, card nhỏ hơn.
- `server.js` restart để nạp data 48/12; validate vũ khí mới.

### Test thật
- 48/48 render không lỗi; 12 hero chạy đủ S1/S2/S3/ULT/attack/throw không lỗi.
- Filter 13 chip; online 2 client chọn hero + vũ khí mới, sync tên/weapon, HP 1000→872.
- Pixelfx load 25 ID, spawn/decay đúng, không lỗi console.
- FPS headless 1440×900 DPR1: 36.

### BLOCKED / chưa làm
- **15 vũ khí**: mới 12 (gồm none). Chưa làm whip / dual_pistols / shield.
- **Sprite sheet**: vẫn vector Canvas; chưa tạo atlas thật.
- **VFX Lab**: chưa có màn hình browse 244 effect; registry runtime chỉ 25.
- **Arcade/Survival/AI nâng cao/Gamepad**: chưa làm.
- **Internet WSS / rematch online sau KO**: BLOCKED như trước.
- **FPS 60**: chưa đạt và chưa đo GPU thật.


## 2026-12-06 19:45 — HY4 Flash (P0 VFX Director + P1 12 sân)
- P0: `vfx-director.js` gom mọi VFX vào một event pipeline; bỏ chồng HA.FX/HA.PFX tại `applyHit`, ULT impact chờ hit-confirm, jitter có seed, ngân sách effect 4/10/18 theo chất lượng, setting VFX intensity.
- P1: thêm 6 map (crystal/bamboo/icehall/neon/observatory/ruins), render 4–5 lớp theo `m.theme`, hoa văn sàn riêng, preview riêng. Cache gradient caustic cho map crystal (33→37 fps headless).
- P2: VFX Lab (`vfx-lab.js`) preview effect ID thật, scale/flip/nền/anchor, RAF tự dừng.
- Sửa copy: footer index.html không còn "chạy cục bộ, không có server"; lead thành 12 sân.
- PASS: syntax, 48/12/12/12, director, lab, best-of-3, rematch 1 RAF, mobile, build:pfx.
- FPS headless 1366×768: 40 rooftop / 37 crystal / 43 neon / 44 ruins. Chưa đo GPU thật.
- BLOCKED: sprite sheet thật, 15 vũ khí, 244 effect đầy đủ, Arcade/Survival, online rematch sau KO, Internet WSS, FPS 60 máy thật.


## 2026-12-06 19:58 — Online VFX event
- `server.js`: `pushEvent()` + `r.evId/r.events`, phát event cho melee/projectile/field/KO, gửi một lần qua snapshot.
- `online.js`: bỏ spawn VFX theo chênh lệch HP, chuyển sang event server; dedupe bằng `eventId`.
- PASS: 2 client cùng nhận 6 event, HP khớp 1213/857, dedupe đúng.
- Vẫn BLOCKED: rematch sau KO e2e (không ép được KO ổn định bằng automation), Internet WSS.


## 2026-12-06 20:30 — bục cao + 3 môn cờ + movelist/frame data
- **Bục đứng cao**: `MAPS[*].platforms` (3 bục/sân), vật lý hạ cánh theo bục trong `fighter.js`, `↓+nhảy` để rơi xuống, vẽ bục có đế đỡ/mép sáng/vạch mốc, server dùng cùng `fighter.js` nên khớp online.
- **Bàn cờ**: `board.js` (luật cờ tướng/cờ vua/cờ lật + AI minimax), `board-ui.js` (UI, hiệu ứng ăn quân/lật quân/phong quân/nhập thành/thắng thua), `board-online.js` + `server.js` phòng cờ authoritative (`bCreate/bJoin/bMove/bNew`).
- **Movelist**: modal liệt kê frame data + cờ cơ chế từ data runtime; nút trong panel P1/P2.
- **Training frame data**: panel cập nhật mỗi khung hình (đòn/loại/frame/pha/sar/dmg/reach/hitstun/blockstun/cost) + lịch sử input.
- **Online cải thiện**: snapshot 20→30Hz, dự đoán nội bộ cho nhân vật của mình (chỉ kéo về khi lệch >90px), ping 2s + badge độ trễ trên HUD, input liên tục 30Hz + action gửi ngay, rate limit 120→300.
- PASS: 48/12/12/12, 3 môn cờ đi được với AI (hist 2 nước), nhập thành có animation, online cờ 2 client (P1 đi → P2 thấy, P2 đi → P1 thấy), online đấu máy HP đồng bộ 1213/846, platform landing y=-190, best-of-3, mobile không tràn.
- BLOCKED: rematch online sau KO (không ép được KO ổn định), Internet WSS, sprite sheet thật, 15 vũ khí, Arcade/Survival.
