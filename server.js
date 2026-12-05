/* Hustle Arena — server.js — authoritative 1v1 room server.
 * Không dependency: WebSocket handshake/frame tự xử lý bằng Node core.
 * Chạy: node server.js   (port mặc định 8787, có thể đổi qua env PORT)
 * Game client tĩnh có thể mở bằng file:// hoặc http server khác; chỉ cần WS tới đây.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const PORT = Number(process.env.PORT || 8787);
const TICK = 1000 / 60;
const SNAP_MS = 50;              // 20 Hz snapshot
const CODE_LEN = 5;
const ROOM_TTL = 30 * 60 * 1000; // 30 phút không hoạt động thì xoá
const MAX_MSG = 4096;
const HEARTBEAT_MS = 15000;

// ---------- nạp dữ liệu nhân vật từ data.js (dùng chung nguồn thật) ----------
let CHARS = {};
try {
  const src = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
  const ctx = { window: {}, Math, Date, Object, Array, Set, Map, JSON, console };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  CHARS = ctx.window.HA ? ctx.window.HA.CHARS : {};
} catch (e) {
  console.error('[data] cannot load data.js:', e.message);
}
const ids = Object.keys(CHARS);

// ---------- WebSocket tối giản ----------
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function send(ws, obj) {
  if (!ws || ws.readyState !== 1) return;
  const payload = Buffer.from(JSON.stringify(obj));
  const len = payload.length;
  let head;
  if (len < 126) { head = Buffer.alloc(2); head[1] = len; }
  else if (len < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  head[0] = 0x81;
  try { ws.socket.write(Buffer.concat([head, payload])); } catch (e) { /* ignore */ }
}

function parseFrames(ws, chunk) {
  ws.buf = Buffer.concat([ws.buf || Buffer.alloc(0), chunk]);
  while (ws.buf.length >= 2) {
    const b0 = ws.buf[0], b1 = ws.buf[1];
    const masked = (b1 & 0x80) !== 0;
    let len = b1 & 0x7f, off = 2;
    if (len === 126) { if (ws.buf.length < 4) return; len = ws.buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (ws.buf.length < 10) return; len = Number(ws.buf.readBigUInt64BE(2)); off = 10; }
    if (len > MAX_MSG) { ws.buf = Buffer.alloc(0); return; }
    const maskLen = masked ? 4 : 0;
    if (ws.buf.length < off + maskLen + len) return;
    let data = ws.buf.slice(off + maskLen, off + maskLen + len);
    if (masked) {
      const mask = ws.buf.slice(off, off + 4);
      data = Buffer.from(data);
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
    }
    ws.buf = ws.buf.slice(off + maskLen + len);
    const op = b0 & 0x0f;
    if (op === 8) { try { ws.socket.end(); } catch (e) {} return; }
    if (op === 9) {
      const pong = Buffer.from([0x8a, len]);
      try { ws.socket.write(Buffer.concat([pong, data])); } catch (e) {}
      continue;
    }
    if (op !== 1) continue;
    let msg;
    try { msg = JSON.parse(data.toString('utf8')); } catch (e) { continue; }
    if (!msg || typeof msg.t !== 'string') continue;
    handle(ws, msg);
  }
}

function closeWs(ws) {
  if (ws.readyState === 3) return;
  ws.readyState = 3;
  const idx = sockets.indexOf(ws);
  if (idx >= 0) sockets.splice(idx, 1);
  onDisconnect(ws);
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, sockets: sockets.length, chars: ids.length }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('Hustle Arena online server. Health: /health');
});

const sockets = [];
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const ws = { socket, readyState: 1, buf: Buffer.alloc(0), room: null, token: null, player: -1,
    lastSeen: Date.now(), rate: 0, rateT: Date.now() };
  sockets.push(ws);
  socket.on('data', c => { ws.lastSeen = Date.now(); parseFrames(ws, c); });
  socket.on('close', () => closeWs(ws));
  socket.on('error', () => closeWs(ws));
});

// ---------- phòng ----------
const rooms = new Map();

function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do {
    c = '';
    for (let i = 0; i < CODE_LEN; i++) c += alphabet[(Math.random() * alphabet.length) | 0];
  } while (rooms.has(c));
  return c;
}

function roomPublic(r) {
  return {
    code: r.code, phase: r.phase,
    p: r.players.map(p => p ? {
      name: p.name, char: p.char, ready: p.ready, connected: !!p.ws, token: p.token
    } : null),
    map: r.map, countdown: Math.ceil(r.countdown), winner: r.winner
  };
}

function broadcast(r, obj) {
  for (const p of r.players) if (p && p.ws) send(p.ws, obj);
}

function onDisconnect(ws) {
  const r = ws.room;
  if (!r) return;
  const p = r.players[ws.player];
  if (p) p.ws = null;
  broadcast(r, { t: 'room', room: roomPublic(r), note: 'Đối thủ mất kết nối' });
}

function fail(ws, code, msg) { send(ws, { t: 'error', code, msg }); }

function handle(ws, m) {
  // schema tối thiểu + rate limit
  const now = Date.now();
  if (now - ws.rateT > 1000) { ws.rate = 0; ws.rateT = now; }
  if (++ws.rate > 90) { fail(ws, 'RATE', 'Gửi quá nhanh'); return; }
  ws.lastSeen = now;

  if (m.t === 'ping') { send(ws, { t: 'pong' }); return; }

  if (m.t === 'create') {
    if (ws.room) fail(ws, 'IN_ROOM', 'Đang ở trong phòng');
    const code = newCode();
    const r = {
      code, phase: 'lobby', players: [null, null], map: 'rooftop',
      countdown: 0, winner: -1, lastActive: now, tick: 0, inputs: [{}, {}]
    };
    const token = crypto.randomBytes(8).toString('hex');
    r.players[0] = { ws, token, name: String(m.name || 'P1').slice(0, 16), char: null, ready: false,
      x: -180, y: 0, vx: 0, vy: 0, facing: 1, hp: 1000, maxHp: 1000, energy: 0,
      state: 'idle', attack: null, atkFrame: 0, hitstun: 0, blocking: false, combo: 0,
      lastInputSeq: 0, dmgDealt: 0, input: {} };
    ws.room = r; ws.player = 0; ws.token = token;
    rooms.set(code, r);
    send(ws, { t: 'joined', code, seat: 0, token, room: roomPublic(r) });
    return;
  }

  if (m.t === 'join') {
    if (ws.room) fail(ws, 'IN_ROOM', 'Đang ở trong phòng');
    const code = String(m.code || '').toUpperCase().trim();
    const r = rooms.get(code);
    if (!r) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng'); return; }
    if (r.players[1] && r.players[1].ws) { fail(ws, 'FULL', 'Phòng đã đầy'); return; }
    const token = crypto.randomBytes(8).toString('hex');
    const slot = r.players[1] && !r.players[1].ws ? 1 : 1;
    const old = r.players[1];
    r.players[1] = { ws, token, name: String(m.name || 'P2').slice(0, 16), char: old ? old.char : null,
      ready: false, x: 180, y: 0, vx: 0, vy: 0, facing: -1, hp: 1000, maxHp: 1000, energy: 0,
      state: 'idle', attack: null, atkFrame: 0, hitstun: 0, blocking: false, combo: 0,
      lastInputSeq: 0, dmgDealt: 0, input: {} };
    ws.room = r; ws.player = slot; ws.token = token;
    r.lastActive = now;
    broadcast(r, { t: 'joined_all', room: roomPublic(r) });
    send(ws, { t: 'joined', code, seat: slot, token, room: roomPublic(r) });
    return;
  }

  if (m.t === 'reconnect') {
    const code = String(m.code || '').toUpperCase().trim();
    const r = rooms.get(code);
    if (!r) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng'); return; }
    const idx = r.players.findIndex(p => p && p.token === m.token);
    if (idx < 0) { fail(ws, 'BAD_TOKEN', 'Phiên không hợp lệ'); return; }
    const p = r.players[idx];
    if (p.ws && p.ws !== ws) { fail(ws, 'TAKEN', 'Đang có kết nối'); return; }
    p.ws = ws; ws.room = r; ws.player = idx; ws.token = p.token;
    r.lastActive = now;
    broadcast(r, { t: 'room', room: roomPublic(r), note: 'Đã kết nối lại' });
    send(ws, { t: 'joined', code, seat: idx, token: p.token, room: roomPublic(r) });
    return;
  }

  const r = ws.room;
  if (!r) { fail(ws, 'NO_ROOM', 'Chưa vào phòng'); return; }
  r.lastActive = now;
  const p = r.players[ws.player];

  if (m.t === 'pick') {
    if (r.phase !== 'lobby' && r.phase !== 'result') { fail(ws, 'PHASE', 'Không thể đổi lúc này'); return; }
    const ch = String(m.char || '');
    if (!CHARS[ch] || ids.indexOf(ch) < 0) { fail(ws, 'BAD_CHAR', 'Nhân vật không hợp lệ'); return; }
    p.char = ch; p.ready = false;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    return;
  }

  if (m.t === 'map') {
    if (ws.player !== 0) { fail(ws, 'HOST', 'Chỉ chủ phòng đổi sân'); return; }
    const map = String(m.map || '');
    if (!['rooftop', 'shrine', 'forge', 'void', 'storm', 'abyss'].includes(map)) { fail(ws, 'BAD_MAP', 'Sân không hợp lệ'); return; }
    r.map = map;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    return;
  }

  if (m.t === 'ready') {
    if (!p.char) { fail(ws, 'NO_CHAR', 'Chưa chọn nhân vật'); return; }
    p.ready = !!m.value;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    if (r.phase === 'lobby' && r.players[0] && r.players[1] && r.players[0].ready && r.players[1].ready) {
      beginMatch(r);
    }
    return;
  }

  if (m.t === 'leave') {
    leaveRoom(ws);
    return;
  }

  if (m.t === 'rematch') {
    if (r.phase !== 'result') { fail(ws, 'PHASE', 'Chưa kết thúc trận'); return; }
    p.ready = !!m.value;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    if (r.players[0] && r.players[1] && r.players[0].ready && r.players[1].ready) beginMatch(r);
    return;
  }

  if (m.t === 'input') {
    if (r.phase !== 'fight') return;
    const seq = Number(m.seq) || 0;
    if (seq <= p.lastInputSeq) return;      // chống replay
    p.lastInputSeq = seq;
    p.input = {
      mx: clamp(Number(m.mx) || 0, -1, 1),
      my: clamp(Number(m.my) || 0, -1, 1),
      block: !!m.block,
      attack: !!m.attack, s1: !!m.s1, s2: !!m.s2, s3: !!m.s3,
      ult: !!m.ult, combo: !!m.combo, jump: !!m.jump, dash: !!m.dash
    };
    return;
  }
}

function leaveRoom(ws) {
  const r = ws.room;
  if (!r) return;
  broadcast(r, { t: 'left', seat: ws.player, room: roomPublic(r) });
  ws.room = null; ws.player = -1;
  if (ws.token) {
    const p = r.players.find(x => x && x.token === ws.token);
    if (p) p.ws = null;
  }
  rooms.delete(r.code);
  send(ws, { t: 'left_ok' });
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function beginMatch(r) {
  r.phase = 'fight';
  r.countdown = 3;
  r.winner = -1;
  r.tick = 0;
  const specs = r.players.map((p, i) => {
    const c = CHARS[p.char] || CHARS[ids[i % ids.length]];
    p.maxHp = c.hp; p.hp = c.hp; p.energy = 0;
    p.x = i === 0 ? -180 : 180; p.y = 0; p.vx = 0; p.vy = 0;
    p.facing = i === 0 ? 1 : -1;
    p.state = 'idle'; p.attack = null; p.atkFrame = 0; p.hitstun = 0; p.combo = 0;
    p.ready = false; p.lastInputSeq = 0; p.input = {}; p.dmgDealt = 0;
    return c;
  });
  broadcast(r, { t: 'start', room: roomPublic(r), chars: specs.map(c => ({ id: c.id, name: c.name, color: c.color })) });
}

function moveFor(p, kind) {
  const c = CHARS[p.char];
  if (!c) return null;
  if (kind === 's1') return c.skills[0].variants.n;
  if (kind === 's2') return c.skills[1].variants.n;
  if (kind === 's3') return c.skills[2].variants.n;
  if (kind === 'ult') return c.ult.variants.n;
  // đánh thường: dùng nhịp 1 của kiếm làm chuẩn tối giản, scale theo chỉ số nhân vật
  return {
    name: 'Đánh', startup: 5, active: 7, recovery: 10,
    dmg: Math.round(16 * (c.stats.atk / 3)), hitstun: 12,
    kbx: 90, kby: -20, reach: 78, hitH: 72, yOff: -72
  };
}

function stepFighter(r, i, dt) {
  const p = r.players[i], o = r.players[1 - i];
  if (!p || !p.char) return;
  const c = CHARS[p.char];
  const inp = p.input || {};
  p.energy = Math.min(100, p.energy + dt * 3.6);

  if (p.hitstun > 0) { p.hitstun -= dt; p.state = 'hitstun'; }
  else if (p.attack) {
    const m = p.attack;
    p.atkFrame += 1;
    const total = m.startup + m.active + m.recovery;
    p.state = 'attack';
    if (p.atkFrame >= m.startup && p.atkFrame <= m.startup + m.active && !m._hit) {
      const dx = (o.x - p.x) * p.facing;
      if (dx > 0 && dx < (m.reach || 78) + 24 && Math.abs(p.y - o.y) < 110 && o.hitstun <= 0) {
        m._hit = true;
        let dmg = m.dmg || 10;
        if (o.blocking) dmg *= 0.12;
        else {
          o.combo++;
          dmg *= Math.max(0.35, Math.pow(0.88, Math.max(0, o.combo - 1)));
        }
        o.hp = Math.max(0, o.hp - dmg);
        o.vx = p.facing * (m.kbx || 90);
        if (m.kby) { o.vy = m.kby; o.y = -1; }
        o.hitstun = Math.max(o.hitstun, (m.hitstun || 12) / 60);
        o.state = 'hitstun';
        o.blocking = false;
        p.dmgDealt += dmg;
        if (!o.blocking) p.energy = Math.min(100, p.energy + dmg * 0.14);
      }
    }
    if (p.atkFrame >= total) { p.attack = null; p.atkFrame = 0; p.state = 'idle'; }
  } else {
    p.blocking = !!inp.block;
    p.state = p.blocking ? 'block' : (Math.abs(inp.mx) > 0.1 ? 'walk' : 'idle');
    const speed = (c.speed || 270) * (p.blocking ? 0.2 : 1);
    p.vx += ((inp.mx || 0) * speed - p.vx) * 0.35;
    p.facing = o.x > p.x ? 1 : -1;

    if (inp.jump && p.y === 0) { p.vy = -(c.jump || 800); p.y = -1; p.state = 'jump'; }
    if (inp.dash) {
      const cost = 0;
      if (cost >= 0) p.vx = p.facing * 700;
    }
    let kind = null, cost = 0;
    if (inp.ult && p.energy >= 100) { kind = 'ult'; cost = 100; }
    else if (inp.s3 && p.energy >= 20 && (c.skills[2].cost <= 20)) { kind = 's3'; cost = c.skills[2].cost; }
    else if (inp.s2 && p.energy >= 15) { kind = 's2'; cost = c.skills[1].cost || 12; }
    else if (inp.s1) { kind = 's1'; cost = c.skills[0].cost || 0; }
    else if (inp.combo && p.energy >= 40) { kind = 's1'; cost = 40; }
    else if (inp.attack) { kind = 'basic'; cost = 0; }
    if (kind && p.energy >= cost) {
      const m = moveFor(p, kind);
      if (m) { p.energy -= cost; p.attack = Object.assign({}, m, { _hit: false }); p.atkFrame = 0; }
    }
  }

  // vật lý đơn giản, có giới hạn sân
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.y < 0) { p.vy += 2400 * dt; } else { p.y = 0; p.vy = 0; }
  const half = 900;
  if (p.x < -half) { p.x = -half; p.vx = 0; }
  if (p.x > half) { p.x = half; p.vx = 0; }
  if (Math.abs(p.x - o.x) < 44) {
    const dir = p.x < o.x ? -1 : 1;
    p.x += dir * 22;
  }
}

function snapshot(r) {
  return {
    t: 'snap', code: r.code, phase: r.phase, tick: r.tick,
    time: Math.max(0, 99 - r.tick / 60),
    p: r.players.map((p, i) => p ? {
      x: Math.round(p.x), y: Math.round(p.y), facing: p.facing,
      hp: Math.max(0, Math.round(p.hp)), maxHp: p.maxHp,
      energy: Math.round(p.energy), state: p.state,
      atk: p.attack ? p.attack.name : null,
      frame: p.atkFrame, hitstun: +p.hitstun.toFixed(2),
      blocking: p.blocking, combo: p.combo, dmg: Math.round(p.dmgDealt)
    } : null)
  };
}

setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) {
    if (now - r.lastActive > ROOM_TTL) { rooms.delete(code); continue; }
    if (r.phase === 'fight' && r.countdown > 0) {
      r.countdown -= TICK / 1000;
      if (r.countdown <= 0) { r.countdown = 0; broadcast(r, { t: 'fight' }); }
    }
    if (r.phase === 'fight' && r.countdown <= 0) {
      r.tick++;
      stepFighter(r, 0, 1 / 60);
      stepFighter(r, 1, 1 / 60);
      if (r.players[0].hp <= 0 || r.players[1].hp <= 0 || r.tick >= 99 * 60) {
        r.phase = 'result';
        r.winner = r.players[0].hp === r.players[1].hp ? -1 : (r.players[0].hp > r.players[1].hp ? 0 : 1);
        broadcast(r, { t: 'result', winner: r.winner, room: roomPublic(r), stats: r.players.map(p => ({ dmg: Math.round(p.dmgDealt), hp: Math.round(p.hp) })) });
      }
    }
    if (r.tick % 3 === 0 || r.phase !== 'fight') broadcast(r, snapshot(r));
  }
}, TICK);

setInterval(() => {
  const now = Date.now();
  for (const ws of sockets.slice()) if (now - ws.lastSeen > HEARTBEAT_MS * 2) closeWs(ws);
  for (const ws of sockets) if (now - ws.lastSeen > HEARTBEAT_MS) send(ws, { t: 'ping' });
}, HEARTBEAT_MS / 2);

server.listen(PORT, () => console.log(`Hustle Arena online server on http://localhost:${PORT}  health: /health`));
