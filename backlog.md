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


## 2026-12-08 — V3: online đội 1v1→5v5, cờ 2D/3D, minigame, đại tu UI

### P0 — Backend & transport
- `server.js` **viết lại**: bỏ kiến trúc 2 ghế (`players[0]/[1]`, `otherSeat`, `1 - seat`).
  - `players: Map`, `teams {A:[5], B:[5]}`, mỗi người có `id/team/slot/token/ping/ready`.
  - Vòng lặp combat duyệt **danh sách actor động** (tối đa 10), mỗi actor có `team`, `slotId`, `_opp` = địch gần nhất.
  - Hitbox/projectile/field lọc theo team; `friendlyFire` bật/tắt.
  - KO theo `lives`, respawn 2.6s; hết hiệp khi một đội hết người sống.
  - Best-of-N, time limit (so tổng % máu), score A/B, `roundend` → `nextRound`.
  - Cân bằng lệch người: `hpMul = clamp((nFoe/nOwn)^0.8, 1, 3.2)`.
  - Phòng: create/join/reconnect, public list, lock room, **lock slot**, kick, transfer host, rules/map (reset ready), CPU fill, rematch.
  - `/ws` path, origin allowlist (`ALLOWED_ORIGINS`), heartbeat 15s, timeout 45s, max message 8KB, rate 300/s, reconnect grace 30s.
  - Snapshot 30Hz (>4 actor: 20Hz) + `ack` seq + event id.
  - `/health`, `/rooms`, `/room?code=` (debug read-only).
- `online.js` **viết lại**: lobby 2 đội × 5 slot, ping từng người, chọn char/weapon, rules host, ready, start, kick/host/lock, link mời, reconnect tự động, HUD máu từng người, camera theo nhóm, nội suy + dự đoán cục bộ.

### P2 — Bàn cờ online
- Server: `bCreate` nhận `side` (first/second), `bUndoReq/bUndoAns`, `bDrawOffer/bDrawAns`, `bResign`, `bRematch`, `bSwap`, lịch sử `moves`.
- Client: nút xin đi lại / xin hoà / đầu hàng / đấu lại / copy mã / rời, trạng thái bên, reconnect.
- **Sửa 4 lỗi luật gốc** trong `board.js`:
  1. Pháo không đi được khi không có ngòi (điều kiện `screen` đảo).
  2. Tượng qua sông (điều kiện `xqRiver` đảo).
  3. Tốt đi ngang trước khi qua sông (đảo).
  4. Chiếu bí trao thắng cho bên bị chiếu; thêm stalemate = hoà cho cờ vua.

### P3 — 3D
- `board3d.js` mới: WebGL1, shader Phong + specular + rim, bóng đổ hình học (projection matrix), camera orbit/zoom/pinch, auto-fit.
- Mesh sinh bằng primitive: 7 quân cờ tướng, 6 quân cờ vua, đĩa cờ lật 2 mặt, 3 loại bàn.
- Animation: đi quân (có cung nhảy cho Mã/Pháo), nhập thành trượt, ăn quân mờ dần, phong cấp, lật đĩa quanh trục X, vòng chiếu.
- Overlay 2D vẽ ký tự Hán đúng loại quân, đúng phe.
- Fallback 2D nếu không có WebGL; mức hiệu ứng Tắt/Thấp/Vừa/Cao.

### P4 — UI
- Hub 3 nhóm: ĐỐI KHÁNG / BÀN CỜ / MINIGAME & THỬ THÁCH.
- `ui.js`: modal dùng chung — nút X sticky, click nền, Esc, modal chồng nhau, chặn click xuyên.
- `minigames.js`: Phản Xạ, Chuỗi Hoàn Hảo, Đoán Nguyên Tố + kỷ lục localStorage.
- CSS mới cho hub, lobby đội, HUD online nhiều người, bàn 3D, minigame; responsive 360→1920.

### Test đã chạy (Playwright + Node)
- PASS: 48/12/12/12; 1v1 online (HP sync); 2v2 4 client (chỉ điều khiển fighter của mình); 1v3 (HP 4099 = 3^0.8); 5v5 **10 client thật** (10/10 nhận 10 actor); reconnect (reconnects=1); rematch sau KO; best-of-3 sang hiệp 2 (HP reset); lobby full/wrong code/kick/host/lock/lock slot; board online move/undo/draw/resign/rematch/reconnect/side; 25 assert luật cờ; 3D click đúng ô; 2D↔3D giữ state; modal X/nền/Esc/click-through; responsive 5 kích thước 0 overflow; minigame chơi được.
- FPS headless: offline 1v1 ~47, bàn 3D ~41.

### BLOCKED / chưa làm (giữ nguyên, không đánh PASS)
- **Cross-network 4G ↔ Wi-Fi**: chưa deploy server công khai, chưa có 2 thiết bị khác mạng.
- **60 FPS GPU thật**: chỉ đo headless.
- **Sprite riêng cho 48 nhân vật**: vẫn 6 archetype × 6 nguyên tố + 12 hero thiết kế.
- **WebRTC/TURN**: chưa làm; đang dùng WebSocket trung tâm.
- **Puzzle cờ / achievement dài hạn / lịch sử ván**: chưa làm.
- **244 Pixelfx effect**: vẫn 25.


## 2026-12-08 12:47 — V3/V4 audit remediation: luật, 2D/3D, minigame, tích hợp

### Phases đã chạy theo đúng thứ tự (mỗi phase dừng để test trước khi sang phase sau)
- **Phase 1 — luật**: `board.js` — chiếu bí `winner = other(st.turn)`; hết nước không bị chiếu → `draw` + `info.stalemate` (dùng chung chess/xiangqi); Pháo đi thường có ngòi `screen === 0`, ăn cần đúng một ngòi.
- **Phase 2 — 2D**: file mới `board-pieces-2d.js` (sprite vector pre-render), `board-ui.js` (bàn gỗ/đá/felt, animation trượt/cung nhảy, sóng lật cờ, banner chiếu bí có hit-stop), `index.html` nạp script.
- **Phase 3 — 3D**: `board3d.js` thêm `segment/limbs/rider`, tượng có đầu/cổ/vai/tay/chân; cutscene ăn quân 0,56 s đếm bằng `slides` + cubic ease, chạm để bỏ qua; preview quân xoay/zoom dùng chính mesh; `?3d=0` tắt hẳn 3D.
- **Phase 4 — tích hợp**: sửa phong cấp chọn Hậu/Xe/Tượng/Mã (`promoTo` truyền vào move đã chọn); cập nhật chữ hub/README để bàn cờ và minigame là trụ cột ngang hàng.

### Kết quả test thực tế
| Hạng mục | Kết quả | Bằng chứng |
|---|---|---|
| `npm run check` | PASS | exit 0, 11 file JS |
| Luật cờ Node | PASS | 22 assert (pháo, tượng, tốt, phi tướng, chiếu bí, stalemate, mở màn 44/20/4) |
| Phong cấp 4 quân | PASS | Node 4/4 `q/r/b/n`; browser chọn `n` → `board[0][0]={t:'n'}` |
| Fool's Mate | PASS | browser `status:'win'`, `winner:'b'`, banner "Đen THẮNG / CHIẾU BÍ" |
| Nhập thành / ăn qua đường / Mã nhảy | PASS | browser: Vua `g1`, Xe `f1`, `h1` rỗng; tốt trắng bị xóa; `board[5][2]={t:'n'}` |
| Online cờ | PASS | tạo/join/đi sai lượt/undo/draw/resign/rematch/reconnect (các lượt trước) |
| 2D/3D | PASS | `hist` 1→1 khi đổi view; 2D 60 FPS headless |
| Cutscene 3D | PASS | `clashActive: true` giữa nước ăn, chạm → `false`, `hist` không đổi |
| Preview / `?3d=0` | PASS | 6 quân, đổi phe, xoay; nút 3D bị disable kèm ghi chú |
| Cross-network 4G ↔ Wi-Fi | BLOCKED | chưa deploy server công khai, chưa có 2 thiết bị khác mạng |
| GPU/60 FPS thiết bị thật | BLOCKED | chỉ đo headless |
| Vendored Three.js (`build-three.mjs`) | KHÔNG LÀM | V4 yêu cầu giữ renderer hiện tại nếu nâng cấp an toàn; không thêm dependency |
| Insufficient material / threefold | TODO | chưa có, hiện chỉ 50/100 halfmove |

### Quyết định VFX
Không gộp hiệu ứng bàn cờ vào `HA.VFX.emit`: hiệu ứng bàn cờ nằm trên canvas/tọa độ riêng của `board-ui.js`, trong khi `HA.VFX` được vòng lặp trận đấu vẽ vào canvas khác với ngân sách combat. Gộp sẽ sửa cả hai loop và làm sai ngữ nghĩa event combat.


## 2026-12-08 12:51 — M1/M2 (V4): bảo mật P0 + test suite + UI còn tồn

### Đã sửa
- `server.js`:
  - `NODE_ENV=production` + `ALLOWED_ORIGINS` rỗng hoặc `*` → **từ chối khởi động**; origin chuẩn hoá bằng `URL`, so sánh `protocol//host`, từ chối origin thiếu.
  - `/room?code=` debug **tắt mặc định**; chỉ bật với `ENABLE_DEBUG_ENDPOINTS=true` + `ADMIN_SECRET`, so sánh timing-safe.
  - `/rooms` bỏ field `host`, chỉ giữ thông tin công khai tối thiểu.
  - Rate limit HTTP 60 req/s/IP, handshake WS 12/s/IP; chặn `__proto__`/`constructor`/`prototype` trong message.
  - `SIGTERM`/`SIGINT` gửi `{t:'server'}` rồi đóng socket; `online.js` + `board-online.js` hiện thông báo bảo trì.
- `index.html`: modal Online 1v1 cũ thay bằng mô tả backend đội + nút `MỞ PHÒNG ONLINE`; `app.js` thêm action `open-online`.
- `ui.js`: focus trap Tab/Shift+Tab trong modal trên cùng, focus vào nút X khi mở, trả focus về phần tử kích hoạt khi đóng, `role="dialog"` + `aria-modal`.
- `app.js`: portrait roster dùng `IntersectionObserver`, chỉ vẽ thẻ visible/selected, dừng khi `document.hidden`, cleanup observer.
- `tests/` mới + `npm test` (`node:test`, không dependency): `board.test.js`, `fighter.test.js`, `server.test.js`, `static.test.js`, `ws-client.js`.

### Kết quả
| Hạng mục | Kết quả | Bằng chứng |
|---|---|---|
| `npm run check` | PASS | exit 0 |
| `npm test` | PASS | 33 test, 0 fail, 0 skip |
| Production thiếu allowlist | PASS | `spawnSync` exit ≠ 0, stderr có `ALLOWED_ORIGINS` |
| WS origin lạ | PASS | handshake bị từ chối (reject) |
| `/room` khi tắt debug | PASS | HTTP 403 |
| Tạo/join/outsider/token sai | PASS | server thật, raw WebSocket client, `NO_ROOM`/`BAD_TOKEN`/`FULL` |
| Focus trap modal | PASS | focus ban đầu `modal-x`, 8 lần Tab vẫn trong modal, Escape trả về nút `settings` |
| Modal Online cũ | PASS | hết chữ "backend 1v1 / nối server sau", nút mở panel hoạt động |
| Roster + bàn cờ sau tối ưu | PASS | 48 thẻ, bàn cờ 32 quân, 0 lỗi console |
| Cross-network | BLOCKED | chưa deploy WSS công khai + 2 thiết bị khác mạng |
| 3D trên GPU thật | BLOCKED | chỉ headless |


## 2026-12-08 12:58 — Làm mới hệ hiệu ứng (đẹp / hiện đại / nhẹ hơn)

### Đã sửa
- `vfx.js`:
  - Thêm `shockwave()` và `impact()` — lõi trắng bùng, sóng xung kích giãn theo ease-out, tia định hướng, mảnh vỡ, elementBurst theo nguyên tố.
  - Vòng và sóng vẽ 2 lớp (viền mờ rộng + lõi sắc), vẽ cả trước lẫn sau nhân vật.
  - Tia `spark` vẽ lớp glow rộng + lõi sáng + chấm trắng đầu tia bằng `lighter`.
  - Chữ sát thương phóng to khi kết thúc, có shadow màu và viền đen.
  - `FX.motion` chặn rung/flash ở chế độ reduced motion hoặc quality thấp, kể cả khi gọi trực tiếp từ fighter.
- `vfx-director.js`: hit nhẹ dùng sóng nhỏ không flash; hit medium dùng `impact()` mới; heavy có thêm sóng trắng lớn; parry/KO có sóng riêng; event ID vẫn chống phát trùng.
- `board-ui.js`: burst phát glow radial, vòng ăn quân vẽ 2 lớp, làn sóng Othello có vòng lan; hit-stop 0,16s cho chiếu bí.
- `board3d.js`: shader thêm đèn phụ phải + rim light xanh, tượng có khối rõ hơn mà không bị wash out.
- `tests/vfx.test.js` mới: impact, vòng đời shockwave, director, dedupe, reduced motion.

### Kết quả
| Hạng mục | Kết quả | Bằng chứng |
|---|---|---|
| `npm test` | PASS | 38 test, 0 fail |
| Impact trực quan | PASS | ảnh `C:/tmp/pwtest/vfx-best.png`: lõi sáng, 2 vòng sóng, tia cam, số 25, 5 HIT |
| Bàn cờ 2D | PASS | ảnh `vfx-board-capture.png`: vòng ăn quân + glow, bàn vẫn đọc rõ |
| Bàn cờ 3D | PASS | ảnh `vfx-board3d.png`: đèn phụ + rim, quân trắng/đen tách rõ |
| Reduced motion | PASS | test: `shakeAmp === 0` nhưng particles vẫn spawn |
| FPS headless | PASS | combat ~46 FPS 1280×820 (chưa đo GPU thật) |
| GPU thật | BLOCKED | không có thiết bị đo trực tiếp |
