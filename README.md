# HUSTLE ARENA — v3.0

Hustle Arena có ba trụ cột ngang hàng: **đối kháng**, **bàn cờ** và **minigame & thử thách**. Bàn cờ và minigame không phải mục phụ — mỗi nhóm có màn hình, điều khiển và tiến trình riêng. Toàn bộ chạy offline trong trình duyệt; phần online dùng backend WebSocket authoritative (`server.js`).

- **48 đấu sĩ** · 12 nguyên tố · 12 vũ khí · 12 đấu trường · bục đứng cao · chuỗi 6 nhịp
- **Đấu đội online 1v1 → 5v5** (tối đa 10 người thật), phòng theo mã, reconnect
- **Cờ tướng / Cờ vua / Cờ lật**: AI 3 độ khó, 2 người cùng máy, online, **2D và 3D WebGL**
- **Minigame**: Phản Xạ, Chuỗi Hoàn Hảo, Đoán Nguyên Tố — lưu kỷ lục

---

## 1. Chạy local

```bash
# cửa sổ 1 — backend (WebSocket + health)
node server.js                 # http://localhost:8787/health

# cửa sổ 2 — frontend tĩnh
python -m http.server 8123     # http://localhost:8123/index.html
```

Mở `http://localhost:8123/index.html`. Trang tự dùng `ws://localhost:8787` khi chạy localhost.
Có thể đổi server trong **ĐẤU ONLINE → ĐỔI SERVER**, hoặc thêm `?ws=wss://domain/ws` vào URL.

Kiểm tra nhanh:

```bash
curl http://localhost:8787/health
curl http://localhost:8787/rooms
curl "http://localhost:8787/room?code=ABCDE"   # debug trạng thái 1 phòng
```

---

## 2. Deploy backend để chơi khác mạng (4G ↔ Wi-Fi)

GitHub Pages **chỉ host file tĩnh**, không chạy Node. Cần một nơi chạy `server.js` và một tên miền có TLS.

### Cách A — Render / Railway / Fly.io (nhanh nhất)

1. Push repo lên GitHub.
2. Tạo Web Service, root = thư mục dự án, build = `npm install` (không có dependency), start = `node server.js`.
3. Đặt biến môi trường:
   - `PORT` do nền tảng cấp (server đã đọc `process.env.PORT`).
   - `NODE_ENV=production` — nếu bật mà `ALLOWED_ORIGINS` trống hoặc có `*`, server **từ chối khởi động**.
   - `ALLOWED_ORIGINS=https://ten-ban.github.io` — danh sách origin được chuẩn hoá `scheme://host[:port]`; production bắt buộc.
   - Debug `/room?code=` mặc định **tắt**; chỉ bật khi `ENABLE_DEBUG_ENDPOINTS=true` **và** có `ADMIN_SECRET`, gọi kèm `?admin=<secret>`. Không đưa secret vào frontend.
4. Nền tảng cấp domain HTTPS → WebSocket là `wss://<domain>/ws`.
5. Frontend trên GitHub Pages: mở **ĐẤU ONLINE → ĐỔI SERVER**, nhập `wss://<domain>/ws`.

### Cách B — VPS + Caddy (tự động TLS)

```caddyfile
game.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

```bash
node server.js            # chạy nền bằng systemd/pm2
```

Caddy tự cấp chứng chỉ, proxy cả HTTP `/health` và WebSocket `/ws`. Nginx tương đương:

```nginx
location /ws {
  proxy_pass http://127.0.0.1:8787;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 3600s;
}
location / { proxy_pass http://127.0.0.1:8787; }
```

### Vì sao chơi được giữa 4G và Wi-Fi khác nhà mạng

Mọi client **chủ động kết nối ra ngoài** tới một server công khai qua `wss://`. Không có kết nối trực tiếp máy–máy, không cần chung router, không mở port trên điện thoại, không cần IP công cộng. NAT/CGNAT của 4G chỉ chặn kết nối vào, không chặn kết nối ra.

---

## 3. Kiến trúc online

```
Client A ─┐
Client B ─┼── wss://server/ws ──► server.js (authoritative, 60Hz)
Client C ─┘                         ├─ phòng đấu: teams A/B, 1–5 slot
                                    ├─ combat: HP, hitbox, projectile, KO
                                    └─ phòng cờ: luật + lượt + undo/draw/resign
```

- Client **chỉ gửi input** (`mx`, `my`, `block`, `a`, `seq`). Không gửi HP/sát thương/tọa độ.
- Server chạy đúng `fighter.js` + `data.js` của client qua `vm` → cùng frame data, cùng hitbox.
- Snapshot 30Hz (20Hz khi >4 đấu sĩ), event combat có `id` tăng dần để client không phát hiệu ứng hai lần.
- Client nội suy vị trí đối thủ, dự đoán cục bộ cho nhân vật của mình rồi hoà vào snapshot.

### Giao thức (rút gọn)

| Client → Server | Ý nghĩa |
|---|---|
| `create {name, rules}` | tạo phòng, trả `joined {code, token, me, room}` |
| `join {code, name}` | vào phòng theo mã |
| `reconnect {code, token}` | nối lại sau mất mạng |
| `pick {char, weapon}` / `ready {value}` | chọn đấu sĩ / sẵn sàng |
| `team {A/B}` / `slot {team, slot}` | đổi đội / đổi slot |
| `rules {...}` / `map {map}` / `lock` / `lockslot` | chủ phòng đổi luật, sân, khoá |
| `kick {id}` / `host {id}` | mời ra / chuyển chủ phòng |
| `start` / `rematch` / `leave` | bắt đầu / đấu lại / rời |
| `input {seq, mx, my, block, a}` | input trong trận |
| `bCreate/bJoin/bReconnect/bMove/bUndoReq/bUndoAns/bDrawOffer/bDrawAns/bResign/bRematch` | phòng cờ |

| Server → Client | Ý nghĩa |
|---|---|
| `room {room, note}` | lobby state đầy đủ (2 đội × 5 slot) |
| `start {loadout}` | bắt đầu trận, danh sách actor |
| `snap {p[], ev[], time, score, round}` | snapshot authoritative |
| `round {winner, score, matchOver}` / `result {winnerTeam, stats}` | kết hiệp / kết trận |
| `bState {kind, state, info, moves}` | state bàn cờ |

Luật đội: `sizeA`, `sizeB` (1–5), `timeLimit` (0/60/99/120/180), `bestOf` (1/3/5), `lives` (1–3), `friendlyFire`, `fillCpu`.

### Cân bằng đội lệch người

```
hpMul(team) = clamp( (số_địch / số_ta)^0.8 , 1 , 3.2 )
```

Ví dụ: 1v3 → 3^0.8 = **2.41×** máu; 1v5 → 5^0.8 = 3.62 → chặn ở **3.2×**. Sát thương giữ nguyên, nên thời gian chết của đội đông và đội ít gần nhau hơn. Công thức nằm trong `balanceHp()` ở `server.js`.

---

## 4. Bàn cờ — trụ cột thứ hai

Bàn cờ có hub riêng, luật dùng chung giữa client và server (`board.js`), AI 3 độ khó, 2 người cùng máy, online theo mã, hai phong cách quân 2D vector và 3D WebGL, cutscene ăn quân và modal xem thử quân.

| Môn | Bàn | Đã có |
|---|---|---|
| Cờ tướng | 9×10 | cung, sông, phi tướng, ngòi pháo, tượng không qua sông, tốt qua sông đi ngang, chiếu/chiếu bí/khốn bức |
| Cờ vua | 8×8 | nhập thành đúng điều kiện, ăn qua đường, phong cấp chọn quân, chiếu hết, **stalemate = hoà** |
| Cờ lật | 8×8 | lật quân, tự pass, đếm quân, kết thúc |

- AI: `easy` (ngẫu nhiên có nhiễu), `normal` (sâu 1), `hard` (sâu 2). Không phải random trá hình.
- **3D thật**: WebGL, mesh sinh bằng primitive, ánh sáng định hướng + specular, bóng đổ hình học, camera orbit/zoom/pinch. Không dùng CDN, không tải asset ngoài.
- 7 quân cờ tướng có tạo hình riêng: Tướng (mũ + giáp vai + áo bào), Sĩ (mũ tròn + kiếm ngắn), Tượng (voi: vòi, ngà, giáp đầu), Mã (đầu ngựa, bờm, yên), Xe (bánh xe, tháp, cọc cờ), Pháo (nòng ngang, bệ, bánh), Tốt (nón, khiên, giáo).
- 6 quân cờ vua: Vua (vương miện + thánh giá), Hậu (vương miện nhiều điểm), Xe (tháp có lỗ châu mai), Tượng (mitre), Mã (đầu ngựa điêu khắc), Tốt.
- Cờ lật: đĩa dày hai mặt, khi lật xoay quanh trục X thật; mặt trên/mặt dưới khác màu nên màu đổi đúng lúc xoay qua 90°.
- Chuyển 2D/3D **không đổi state** bàn cờ.
- Thiết bị không có WebGL → tự quay về 2D kèm ghi chú.
- Mức hiệu ứng: Tắt / Thấp / Vừa / Cao (lưu máy).

---

## 5. Minigame & thử thách — trụ cột thứ ba

Ba trò chơi có luật, cách tính điểm, điều kiện kết thúc và kỷ lục riêng; được đặt ngay trên trang chủ, không nằm trong menu phụ.

| Trò | Cách chơi | Lưu |
|---|---|---|
| Phản Xạ | 10 lượt, bấm khi ô chuyển xanh, tính trung bình ms | `ha_mini_best` |
| Chuỗi Hoàn Hảo | nhớ chuỗi phím, lặp lại, chuỗi dài dần, 3 mạng | `ha_mini_best` |
| Đoán Nguyên Tố | 10 câu sinh từ `desc` của 12 nguyên tố | `ha_mini_best` |

---

## 6. Điều khiển

- **P1**: `A/D` đi · `W` nhảy · `S` đỡ · `J` đánh (bấm liên tục = chuỗi 6 nhịp) · `K/L/I` chiêu 1/2/3 · `U` tuyệt kỹ · `O` liên hoàn · `G` chụp · `Shift` lướt.
- **P2 cùng máy**: phím mũi tên + `1 2 3 4 5`.
- **Online**: giống P1; nút cảm ứng dùng được, cần điều khiển ảo riêng.
- **Cờ**: chạm/click quân rồi chạm ô đích; 3D kéo để xoay bàn, lăn chuột để zoom.
- `Esc` đóng modal trên cùng.

---

## 7. Cấu trúc file

```
index.html            # khung màn hình + modal
style.css             # giao diện
data.js               # 48 đấu sĩ, 12 nguyên tố, 12 vũ khí, 12 sân
fighter.js            # state machine, pose, hitbox, physics, status
ai.js / game.js       # AI offline + vòng lặp trận + camera + HUD
vfx.js / pixelfx*.js  # hạt, vòng, slash + 25 effect pixel
vfx-director.js       # một cửa vào duy nhất cho VFX
app.js                # điều hướng, roster, map, settings
ui.js                 # quản lý modal dùng chung (X / nền / Esc)
online.js             # lobby đội + trận nhiều người + nội suy
server.js             # backend authoritative (đấu đội + cờ)
board.js              # luật 3 môn cờ + AI (dùng chung client/server)
board-ui.js           # bàn 2D + overlay 3D + hiệu ứng
board3d.js            # engine WebGL + mesh quân cờ + bóng đổ
board-online.js       # client phòng cờ
minigames.js          # 3 minigame
online-config.js      # cấu hình URL WebSocket
```

---

## 8. Kết quả kiểm thử

Chạy bằng Playwright (Chromium headless) + script Node cho luật cờ. Không có mục nào dưới đây được đánh PASS nếu chưa chạy.

| Hạng mục | Kết quả | Ghi chú |
|---|---|---|
| 48 đấu sĩ / 12 nguyên tố / 12 vũ khí / 12 sân | PASS | đọc từ runtime |
| Offline 1v1, best-of-3, intro, HUD, frame panel | PASS | FPS headless ~47 |
| Tạo/join phòng, mã sai, phòng đầy, khoá phòng | PASS | mã sai → `NO_ROOM`, đầy → `FULL` |
| Double-click tạo phòng | PASS | nút bị khoá + server `IN_ROOM` |
| Kick / chuyển host / khoá slot | PASS | có xác nhận trước khi kick |
| Reconnect giữa trận | PASS | đóng socket → tự nối lại, `reconnects=1`, trận tiếp tục |
| Rematch sau KO | PASS | cả 2 bấm, score reset, trận mới |
| 1v1 online | PASS | HP/damage đồng nhất 2 client |
| 2v2 (4 client thật) | PASS | 4 actor, mỗi client chỉ điều khiển fighter của mình |
| 1v3 (4 client thật) | PASS | solo HP 4099 = 1702 × 3^0.8 |
| 5v5 — **10 client thật** | PASS | 10/10 client nhận 10 actor + snapshot, 5 dòng HUD mỗi đội |
| 5v5 (2 người + 8 CPU) | PASS | 10 actor, 10 dòng HUD |
| Đồng bộ sát thương online | PASS | HP giảm đúng trên client đối thủ, event 1 lần |
| Luật cờ tướng | PASS | 25 assert: pháo cần ngòi, tượng không qua sông, tốt qua sông, phi tướng, chiếu bí |
| Luật cờ vua | PASS | nhập thành, chặn nhập thành qua ô bị tấn công, en passant, phong cấp, stalemate = hoà |
| Luật cờ lật | PASS | 4 nước đầu, lật quân, từ chối nước sai |
| Online cờ: tạo/join/đi quân/đi sai lượt/undo/draw/resign/rematch/reconnect | PASS | server xác thực, client chỉ hiển thị |
| Chọn bên đi trước/đi sau | PASS | cờ vua: chọn "đi sau" → Đen |
| 2D/3D không đổi state | PASS | hist giữ nguyên khi chuyển view |
| Click 3D đúng ô | PASS | pick bằng ray-plane |
| WebGL fallback | PASS (code path) | `init()` trả false → 2D + ghi chú |
| Modal: X, nền, Esc, click trong, click xuyên | PASS | đóng panel Online không rời phòng |
| Responsive 360/390/768/1366/1920 | PASS | 0 phần tử tràn ngang |
| Minigame 3 trò | PASS | chơi được, lưu kỷ lục |
| Cross-network 4G ↔ Wi-Fi | **BLOCKED** | chưa deploy server công khai, chưa có 2 thiết bị ở 2 mạng |
| 60 FPS GPU thật | **CHƯA XÁC NHẬN** | chỉ đo headless ~41–47 FPS |

### Lỗi gốc đã phát hiện và sửa trong lần này

1. **Pháo không đi được** khi không có ngòi (điều kiện `screen` bị đảo) — sửa trong `board.js`.
2. **Tượng qua sông** (điều kiện `xqRiver` bị đảo) — sửa.
3. **Tốt đi ngang trước khi qua sông** (điều kiện bị đảo) — sửa.
4. **Chiếu bí trao chiến thắng cho bên bị chiếu** (`st.winner = st.turn`) — sửa, đồng thời thêm stalemate = hoà cho cờ vua.
5. **Server chỉ 2 người**: `players[0]/players[1]`, `otherSeat`, `1 - seat` → viết lại thành danh sách actor động.
6. **Client spam `rooms`** gây rate-limit và nghẽn snapshot — bỏ vòng lặp, chỉ hỏi khi mở/refresh.
7. **Canvas bàn cờ 520px trên mobile** do đo `clientWidth` khi màn hình còn `display:none` — thêm fallback theo `innerWidth`.
8. **Chọn bên đi sau không có tác dụng** — server chỉ nhận 'b'/'w', client gửi 'second' — sửa.

---

## 9. Giới hạn đã biết (không đánh PASS)

- **Cross-network chưa kiểm chứng**: cần deploy `server.js` công khai + 2 thiết bị khác mạng. Test localhost không thay thế được.
- **WebRTC/TURN**: chưa triển khai; kiến trúc hiện tại dùng WebSocket server trung tâm (ổn định hơn qua CGNAT).
- **Hình nhân vật**: 48 đấu sĩ dùng 6 archetype × 6 nguyên tố + 12 vũ khí + pose riêng; chưa có bộ sprite riêng cho từng nhân vật.
- **Model 3D**: sinh bằng primitive, không phải model điêu khắc tỉ mỉ; đủ phân biệt silhouette nhưng không thay thế asset nghệ thuật.
- **Minigame**: 3 trò; chưa có puzzle cờ, nhiệm vụ/achievement dài hạn, lịch sử ván.
- **Pixelfx**: bundle 25 effect (không phải 244).
- **Arcade/Survival**: chưa có.
- **AI cờ mức Khó**: sâu 2, có thể chậm vài giây ở thế trận phức tạp.
- **Hòa cờ vua**: chưa có insufficient material và threefold repetition; hiện chỉ có luật 50/100 halfmove.

---

## 10. Ghi chú kỹ thuật

- `server.js` không dùng dependency; WebSocket RFC6455 tự cài (mask, ping/pong, close, frame >64KB).
- Giới hạn: message ≤ 8KB, rate 300 msg/s/socket, heartbeat 15s, timeout 45s, reconnect grace 30s, room TTL 45 phút.
- `ALLOWED_ORIGINS` (CSV) bật allowlist origin; production bắt buộc, cấm wildcard; WebSocket từ chối origin lạ, thiếu origin và handshake spam.
- `/health`, `/rooms`, `/room` có rate limit 60 req/s/IP; handshake WS 12 lần/s/IP. `/rooms` chỉ trả mã, chế độ, sân, sức chứa — không trả host/HP/token.
- `SIGTERM`/`SIGINT`: server gửi event `server` cho mọi client rồi đóng socket, client hiện thông báo bảo trì và quay về lobby.
- Room chỉ nằm trong RAM: mất khi restart/deploy; chưa có persistence.
- Server dùng `vm` nạp `data.js`, `fighter.js`, `board.js` — sửa luật một chỗ, client và server cùng đổi.
- `/room?code=` là endpoint debug read-only (không lộ token).

## 11. Giấy phép

Code game: MIT. Pixelfx runtime: MIT (xem `THIRD_PARTY_NOTICES.md`).
