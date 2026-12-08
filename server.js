/* Hustle Arena — server.js
 * Backend WebSocket authoritative cho đấu đội 1v1 → 5v5 và 3 môn cờ.
 *
 * - Không dependency: WebSocket (RFC6455) tự viết + node http.
 * - Dùng lại data.js / fighter.js / board.js của client qua vm → cùng luật, cùng frame data.
 * - Server là nguồn dữ liệu chuẩn: HP, damage, cooldown, projectile, va chạm, KO, thắng thua.
 * - Client chỉ gửi input (hướng / nút), không bao giờ gửi HP hay sát thương.
 *
 * Chạy:  node server.js            (PORT mặc định 8787)
 * WSS :  đặt sau reverse proxy TLS (Caddy/Nginx/Cloudflare) → xem README.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const PORT = Number(process.env.PORT || 8787);
const TICK = 1000 / 60;
const CODE_LEN = 5;
const ROOM_TTL = 45 * 60 * 1000;
const RECONNECT_GRACE = 30 * 1000;
const MAX_MSG = 8192;
const HEARTBEAT_MS = 15000;
const MAX_SLOTS = 5;
const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';
const DEBUG_ENDPOINTS = process.env.ENABLE_DEBUG_ENDPOINTS === 'true';
const ADMIN_SECRET = process.env.ADMIN_SECRET || '';

// Origin được chuẩn hoá thành scheme://host[:port], so sánh chính xác.
function normOrigin(raw) {
  if (!raw) return '';
  try { const u = new URL(String(raw)); return u.protocol + '//' + u.host; }
  catch (e) { return ''; }
}
function loadOrigins() {
  const raw = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (IS_PROD && !raw.length) {
    console.error('[config] NODE_ENV=production cần ALLOWED_ORIGINS (danh sách origin frontend).');
    process.exit(1);
  }
  if (IS_PROD && raw.some(s => s === '*')) {
    console.error('[config] production không được dùng wildcard "*" trong ALLOWED_ORIGINS.');
    process.exit(1);
  }
  const out = [];
  for (const r of raw) {
    const n = normOrigin(r);
    if (!n) { console.error('[config] origin không hợp lệ, bỏ qua: ' + r.replace(/[\r\n]/g, '')); if (IS_PROD) process.exit(1); }
    else if (!out.includes(n)) out.push(n);
  }
  return out;
}
const ALLOWED_ORIGINS = loadOrigins();

// ---------- nạp data.js + fighter.js + board.js để dùng chung luật ----------
let HA = {};
try {
  const noop = () => {};
  const FX = new Proxy({ quality: 0, parts: [], rings: [], arcs: [], texts: [], ghosts: [] }, {
    get(t, k) { return k in t ? t[k] : noop; }
  });
  const ctx = {
    window: { HA: { FX, Audio: { sfx: noop }, settings: {} } },
    Math, Date, Object, Array, Set, Map, JSON, console, performance, parseInt, parseFloat, isNaN
  };
  vm.createContext(ctx);
  for (const file of ['data.js', 'fighter.js', 'board.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), ctx, { filename: file });
  }
  HA = ctx.window.HA;
} catch (e) {
  console.error('[boot] cannot load game data:', e.message);
}
const CHARS = HA.CHARS || {};
const WEAPONS = HA.WEAPONS || { none: { id: 'none', name: 'Không dùng' } };
const MAPS = HA.MAPS || {};
const charIds = Object.keys(CHARS);
const weaponIds = Object.keys(WEAPONS);
const mapIds = Object.keys(MAPS);
const BOARD = HA.Board || null;
const DEFAULT_MAP = mapIds[0] || 'rooftop';

// ---------- WebSocket tối giản ----------
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const sockets = new Set();
let clientSeq = 0;

function frame(obj) {
  const payload = Buffer.from(JSON.stringify(obj));
  const len = payload.length;
  let head;
  if (len < 126) { head = Buffer.alloc(2); head[1] = len; }
  else if (len < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  head[0] = 0x81;
  return Buffer.concat([head, payload]);
}
function send(ws, obj) {
  if (!ws || ws.readyState !== 1) return;
  try { ws.socket.write(frame(obj)); if (obj && obj.t === 'snap') ws.snaps = (ws.snaps || 0) + 1; }
  catch (e) { ws.sendErr = (ws.sendErr || 0) + 1; console.error('[send]', e.message); }
}
function sendRaw(ws, buf) { try { ws.socket.write(buf); } catch (e) { /* ignore */ } }

function parseFrames(ws, chunk) {
  ws.buf = Buffer.concat([ws.buf || Buffer.alloc(0), chunk]);
  while (ws.buf.length >= 2) {
    const b0 = ws.buf[0], b1 = ws.buf[1];
    const masked = (b1 & 0x80) !== 0;
    let len = b1 & 0x7f, off = 2;
    if (len === 126) { if (ws.buf.length < 4) return; len = ws.buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (ws.buf.length < 10) return; len = Number(ws.buf.readBigUInt64BE(2)); off = 10; }
    if (len > MAX_MSG) { closeWs(ws); return; }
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
    if (op === 8) { closeWs(ws); return; }
    if (op === 9) { sendRaw(ws, Buffer.concat([Buffer.from([0x8a, len]), data])); continue; }
    if (op !== 1) continue;
    let msg;
    try { msg = JSON.parse(data.toString('utf8')); } catch (e) { continue; }
    if (!msg || typeof msg.t !== 'string') continue;
    try { handle(ws, msg); } catch (e) { console.error('[handle]', msg.t, e.message); }
  }
}

function closeWs(ws) {
  if (ws.readyState === 3) return;
  ws.readyState = 3;
  sockets.delete(ws);
  try { ws.socket.end(); } catch (e) { /* ignore */ }
  onDisconnect(ws);
}

// ---------- HTTP ----------
const httpHits = new Map();
const wsHits = new Map();
function rate(map, key, limit) {
  const now = Date.now();
  let e = map.get(key);
  if (!e || now - e.t > 1000) { e = { t: now, n: 0 }; map.set(key, e); }
  return ++e.n <= limit;
}
function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try { return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); }
  catch (e) { return false; }
}

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  const ip = req.socket.remoteAddress || 'unknown';
  const reqOrigin = normOrigin(req.headers.origin);
  const allowOrigin = ALLOWED_ORIGINS.length ? (ALLOWED_ORIGINS.includes(reqOrigin) ? req.headers.origin : '') : '*';
  const cors = {
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
  };
  if (allowOrigin) cors['Access-Control-Allow-Origin'] = allowOrigin;
  if (!rate(httpHits, ip, 60)) {
    res.writeHead(429, Object.assign({ 'Content-Type': 'application/json' }, cors));
    res.end(JSON.stringify({ ok: false, error: 'rate limit' }));
    return;
  }
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  if (url === '/health') {
    res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors));
    res.end(JSON.stringify({
      ok: true, version: 2, uptime: Math.round(process.uptime()),
      rooms: rooms.size, boardRooms: boardRooms.size, sockets: sockets.size,
      chars: charIds.length, weapons: weaponIds.length, maps: mapIds.length,
      teamModes: '1v1..5v5', wss: !!process.env.TLS_TERMINATED
    }));
    return;
  }
  if (url === '/room') {
    const q = new URL(req.url, 'http://x').searchParams;
    const authorized = DEBUG_ENDPOINTS && !!ADMIN_SECRET && sameSecret(q.get('admin') || '', ADMIN_SECRET);
    if (!authorized) {
      res.writeHead(403, Object.assign({ 'Content-Type': 'application/json' }, cors));
      res.end(JSON.stringify({ ok: false, error: 'debug endpoint disabled' }));
      return;
    }
    const r = rooms.get(String(q.get('code') || '').toUpperCase());
    res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors));
    if (!r) { res.end(JSON.stringify({ ok: false, error: 'no room' })); return; }
    res.end(JSON.stringify({
      ok: true, code: r.code, phase: r.phase, tick: r.tick, round: r.round,
      countdown: +r.countdown.toFixed(2), players: [...r.players.values()].map(p => ({
        id: p.id, name: p.name, team: p.team, char: p.char, ready: p.ready,
        actor: !!p.actor, hp: p.actor ? Math.round(p.actor.hp) : null,
        dead: p.actor ? !!p.actor.dead : null, lives: p.lives, ws: !!p.ws
      })),
      snaps: [...r.players.values()].map(p => p.ws ? p.ws.snaps || 0 : -1),
      sendErr: [...r.players.values()].map(p => p.ws ? p.ws.sendErr || 0 : -1),
      lastActive: r.lastActive, now: Date.now()
    }));
    return;
  }
  if (url === '/rooms') {
    const list = [...rooms.values()].filter(r => r.phase === 'lobby' && !r.locked)
      .slice(0, 30).map(r => ({
        code: r.code, map: r.map, phase: 'lobby',
        count: countOf(r), capacity: r.rules.sizeA + r.rules.sizeB,
        mode: r.rules.sizeA + 'v' + r.rules.sizeB
      }));
    res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors));
    res.end(JSON.stringify({ ok: true, rooms: list }));
    return;
  }
  res.writeHead(200, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, cors));
  res.end('Hustle Arena online server v2 — /health · /rooms · WS /ws');
});

function originOk(req) {
  if (!ALLOWED_ORIGINS.length) return !IS_PROD;  // dev không cấu hình: cho phép; production: đã bị chặn lúc boot
  const o = normOrigin(req.headers.origin);
  return !!o && ALLOWED_ORIGINS.includes(o);
}

server.on('upgrade', (req, socket) => {
  const url = (req.url || '/').split('?')[0];
  const ip = req.socket.remoteAddress || 'unknown';
  if (!rate(wsHits, ip, 12)) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
    socket.destroy(); return;
  }
  if (url !== '/ws' && url !== '/') { socket.destroy(); return; }
  if (!originOk(req)) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.destroy(); return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const ws = {
    id: 'c' + (++clientSeq) + crypto.randomBytes(3).toString('hex'),
    socket, readyState: 1, buf: Buffer.alloc(0), room: null, boardRoom: null,
    lastSeen: Date.now(), rate: 0, rateT: Date.now(), player: null, seat: -1,
    boardSeat: -1, boardToken: null
  };
  sockets.add(ws);
  socket.setNoDelay(true);
  socket.on('data', c => { ws.lastSeen = Date.now(); parseFrames(ws, c); });
  socket.on('close', () => closeWs(ws));
  socket.on('error', () => closeWs(ws));
});

// ---------- tiện ích ----------
function cleanName(v, fb) {
  return String(v == null ? fb : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || fb;
}
function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function fail(ws, code, msg) { send(ws, { t: 'error', code, msg }); }
function newCode(map) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = ''; for (let i = 0; i < CODE_LEN; i++) c += A[(Math.random() * A.length) | 0]; } while (map.has(c));
  return c;
}
function token() { return crypto.randomBytes(8).toString('hex'); }

// =====================================================================
//  PHÒNG ĐẤU ĐỘI
// =====================================================================
const rooms = new Map();

function defaultRules() {
  return { sizeA: 1, sizeB: 1, friendlyFire: false, timeLimit: 99, bestOf: 3, lives: 1, fillCpu: false, autoStart: false };
}
function sanitizeRules(src) {
  const d = defaultRules();
  if (!src || typeof src !== 'object') return d;
  const out = Object.assign({}, d);
  if (src.sizeA != null) out.sizeA = clamp(parseInt(src.sizeA, 10) || 1, 1, MAX_SLOTS);
  if (src.sizeB != null) out.sizeB = clamp(parseInt(src.sizeB, 10) || 1, 1, MAX_SLOTS);
  if (src.timeLimit != null) out.timeLimit = [0, 60, 99, 120, 180].includes(parseInt(src.timeLimit, 10)) ? parseInt(src.timeLimit, 10) : 99;
  if (src.bestOf != null) out.bestOf = [1, 3, 5].includes(parseInt(src.bestOf, 10)) ? parseInt(src.bestOf, 10) : 3;
  if (src.lives != null) out.lives = clamp(parseInt(src.lives, 10) || 1, 1, 3);
  out.friendlyFire = !!src.friendlyFire;
  out.fillCpu = !!src.fillCpu;
  out.autoStart = !!src.autoStart;
  return out;
}
function newPlayer(id, name, team, slot, ws) {
  return {
    id, name, team, slot, ws, token: token(),
    char: null, weapon: 'none', ready: false, rematch: false, ping: 0,
    disconnectedAt: 0, isCpu: false, dmgDealt: 0,
    actor: null, inp: { mx: 0, my: 0, block: false }, buffer: [], lastSeq: 0
  };
}
function makeRoom(ws, name, rules) {
  const code = newCode(rooms);
  const id = ws.id + 'p';
  const p = newPlayer(id, cleanName(name, 'P1'), 'A', 0, ws);
  const r = {
    code, host: id, phase: 'lobby', map: DEFAULT_MAP,
    rules: sanitizeRules(rules), locked: false,
    players: new Map([[id, p]]),
    teams: { A: [id, null, null, null, null], B: [null, null, null, null, null] },
    countdown: 0, winnerTeam: null, score: { A: 0, B: 0 }, round: 1, lockedSlots: new Set(),
    tick: 0, lastActive: Date.now(), projs: [], fields: [], evId: 0, events: [],
    cpuSeq: 0, startedAt: 0
  };
  rooms.set(code, r);
  ws.room = r; ws.player = p; ws.seat = 0;
  return p;
}
function pById(r, id) { return r.players.get(id) || null; }
function teamOf(r, id) {
  if (r.teams.A.includes(id)) return 'A';
  if (r.teams.B.includes(id)) return 'B';
  return null;
}
function slotOf(r, id) {
  const t = teamOf(r, id);
  return t ? r.teams[t].indexOf(id) : -1;
}
function countOf(r) {
  return { A: r.teams.A.filter(Boolean).length, B: r.teams.B.filter(Boolean).length };
}
function pubPlayer(p, r) {
  return {
    id: p.id, name: p.name, team: p.team, slot: p.slot, char: p.char, weapon: p.weapon,
    ready: p.ready, connected: p.isCpu ? true : !!(p.ws && p.ws.readyState === 1),
    ping: p.ping, isCpu: !!p.isCpu, rematch: p.rematch,
    locked: !!(r && r.lockedSlots && r.lockedSlots.has(p.id))
  };
}
function roomPublic(r) {
  return {
    code: r.code, phase: r.phase, host: r.host, map: r.map, rules: r.rules,
    locked: r.locked, countdown: Math.ceil(r.countdown), winnerTeam: r.winnerTeam,
    score: { A: r.score.A, B: r.score.B }, round: r.round,
    teams: { A: r.teams.A.map(id => (id && pById(r, id) ? pubPlayer(pById(r, id), r) : null)), B: r.teams.B.map(id => (id && pById(r, id) ? pubPlayer(pById(r, id), r) : null)) },
    count: countOf(r), capacity: r.rules.sizeA + r.rules.sizeB
  };
}
function broadcast(r, obj) {
  for (const p of r.players.values()) if (p.ws) send(p.ws, obj);
}
function sendRoom(r, note) {
  const msg = { t: 'room', room: roomPublic(r) };
  if (note) msg.note = note;
  broadcast(r, msg);
}
function placeInTeam(r, p, team) {
  const arr = r.teams[team];
  for (let i = 0; i < MAX_SLOTS; i++) {
    if (!arr[i]) { arr[i] = p.id; p.team = team; p.slot = i; return true; }
  }
  return false;
}
function removeFromTeams(r, id) {
  for (const t of ['A', 'B']) {
    const i = r.teams[t].indexOf(id);
    if (i >= 0) r.teams[t][i] = null;
  }
}

function createRoom(ws, m) {
  if (ws.room) { fail(ws, 'IN_ROOM', 'Đang ở trong phòng'); return; }
  const p = makeRoom(ws, m.name, m.rules);
  const r = ws.room;
  send(ws, { t: 'joined', code: r.code, token: p.token, me: pubPlayer(p, r), room: roomPublic(r) });
}

function joinRoom(ws, m) {
  if (ws.room) { fail(ws, 'IN_ROOM', 'Đang ở trong phòng'); return; }
  const code = String(m.code || '').toUpperCase().trim();
  const r = rooms.get(code);
  if (!r) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng ' + code); return; }
  if (r.phase === 'fight' || r.phase === 'countdown') { fail(ws, 'PLAYING', 'Phòng đang thi đấu'); return; }
  if (r.locked) { fail(ws, 'LOCKED', 'Phòng đã khoá'); return; }
  const c = countOf(r);
  if (c.A >= r.rules.sizeA && c.B >= r.rules.sizeB) { fail(ws, 'FULL', 'Phòng đã đủ người'); return; }
  const id = ws.id + 'p';
  const p = newPlayer(id, cleanName(m.name, 'P' + (c.A + c.B + 1)), 'A', 0, ws);
  if (m.char && charIds.includes(String(m.char))) p.char = String(m.char);
  if (m.weapon && weaponIds.includes(String(m.weapon))) p.weapon = String(m.weapon);
  // ưu tiên đội còn thiếu slot theo cấu hình
  let ok = false;
  if (c.A < r.rules.sizeA) ok = placeInTeam(r, p, 'A');
  if (!ok && c.B < r.rules.sizeB) ok = placeInTeam(r, p, 'B');
  if (!ok) ok = placeInTeam(r, p, 'A') || placeInTeam(r, p, 'B');
  if (!ok) { fail(ws, 'FULL', 'Phòng đã đủ người'); return; }
  r.players.set(id, p);
  ws.room = r; ws.player = p;
  r.lastActive = Date.now();
  send(ws, { t: 'joined', code, token: p.token, me: pubPlayer(p, r), room: roomPublic(r) });
  sendRoom(r, p.name + ' đã vào phòng');
}

function reconnectRoom(ws, m) {
  const code = String(m.code || '').toUpperCase().trim();
  const r = rooms.get(code);
  if (!r) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng'); return; }
  let found = null;
  for (const p of r.players.values()) if (p.token === m.token && !p.isCpu) found = p;
  if (!found) { fail(ws, 'BAD_TOKEN', 'Phiên không hợp lệ hoặc đã hết hạn'); return; }
  if (found.ws && found.ws !== ws && found.ws.readyState === 1) { fail(ws, 'TAKEN', 'Tài khoản đang kết nối ở tab khác'); return; }
  found.ws = ws; found.disconnectedAt = 0;
  ws.room = r; ws.player = found;
  r.lastActive = Date.now();
  found.lastSeq = 0; found.buffer = [];
  send(ws, { t: 'joined', code, token: found.token, me: pubPlayer(found, r), room: roomPublic(r), resume: true });
  if (r.phase === 'fight' || r.phase === 'countdown' || r.phase === 'roundend') {
    send(ws, { t: 'start', room: roomPublic(r), loadout: loadoutOf(r), resume: true });
    sendSnapshot(r, ws);
  } else if (r.phase === 'result' && r.lastResult) {
    send(ws, Object.assign({ t: 'result' }, r.lastResult));
  }
  sendRoom(r, found.name + ' đã kết nối lại');
}

function leaveRoom(ws, voluntary) {
  const r = ws.room;
  if (!r) return;
  const p = ws.player;
  if (!p) { ws.room = null; return; }
  const wasFighting = r.phase === 'fight' || r.phase === 'countdown' || r.phase === 'roundend';
  if (voluntary) {
    removeFromTeams(r, p.id);
    r.players.delete(p.id);
    if (p.actor) { p.actor.dead = true; p.actor.hp = 0; }
  } else {
    p.disconnectedAt = Date.now();
    if (p.ws === ws) p.ws = null;
  }
  ws.room = null; ws.player = null;
  if (r.players.size === 0) { rooms.delete(r.code); send(ws, { t: 'left_ok' }); return; }
  if (r.host === p.id) {
    const next = [...r.players.values()].find(x => !x.isCpu);
    r.host = next ? next.id : '';
  }
  if (wasFighting && !voluntary) {
    // giữ trận, actor đứng yên chờ reconnect; hết grace sẽ bị loại
  }
  if (wasFighting && voluntary && r.phase === 'fight') checkRoundEnd(r);
  send(ws, { t: 'left_ok' });
  sendRoom(r, voluntary ? p.name + ' đã rời phòng' : p.name + ' mất kết nối');
  if (r.phase === 'lobby') {
    // thu gọn cấu hình nếu phòng vắng
    const c = countOf(r);
    if (c.A === 0 && c.B === 0) rooms.delete(r.code);
  }
}

// ---------- lobby actions ----------
function canStart(r) {
  if (r.phase !== 'lobby') return false;
  const c = countOf(r);
  if (c.A < 1 && c.B < 1) return false;
  if (!r.rules.fillCpu && (c.A < 1 || c.B < 1)) return false;
  if (c.A > r.rules.sizeA || c.B > r.rules.sizeB) return false;
  if (!r.rules.fillCpu && (c.A !== r.rules.sizeA || c.B !== r.rules.sizeB)) return false;
  for (const id of [...r.teams.A, ...r.teams.B]) {
    if (!id) continue;
    const p = pById(r, id);
    if (!p || p.isCpu) continue;
    if (!p.char || !p.ready) return false;
  }
  return true;
}
function readyAll(r) {
  for (const p of r.players.values()) p.ready = false;
}

function handleLobby(ws, r, p, m) {
  const host = r.host === p.id;
  if (m.t === 'pick') {
    if (r.phase !== 'lobby') { fail(ws, 'PHASE', 'Trận đã bắt đầu'); return; }
    const ch = String(m.char || '');
    if (!charIds.includes(ch)) { fail(ws, 'BAD_CHAR', 'Nhân vật không hợp lệ'); return; }
    const wp = String(m.weapon || 'none');
    if (!weaponIds.includes(wp)) { fail(ws, 'BAD_WEAPON', 'Vũ khí không hợp lệ'); return; }
    p.char = ch; p.weapon = wp; p.ready = false;
    sendRoom(r);
    return;
  }
  if (m.t === 'weapon') {
    if (r.phase !== 'lobby') return;
    const wp = String(m.weapon || 'none');
    if (!weaponIds.includes(wp)) { fail(ws, 'BAD_WEAPON', 'Vũ khí không hợp lệ'); return; }
    p.weapon = wp; p.ready = false; sendRoom(r);
    return;
  }
  if (m.t === 'ready') {
    if (r.phase !== 'lobby') return;
    if (!p.char) { fail(ws, 'NO_CHAR', 'Chọn nhân vật trước khi sẵn sàng'); return; }
    p.ready = !!m.value;
    sendRoom(r);
    if (r.rules.autoStart && canStart(r)) beginMatch(r);
    return;
  }
  if (m.t === 'slot') {
    if (r.phase !== 'lobby') { fail(ws, 'PHASE', 'Trận đã bắt đầu'); return; }
    if (r.lockedSlots.has(p.id)) { fail(ws, 'SLOT_LOCKED', 'Slot của bạn đang bị khoá'); return; }
    const team = m.team === 'B' ? 'B' : 'A';
    const slot = clamp(parseInt(m.slot, 10) || 0, 0, MAX_SLOTS - 1);
    if (slot >= r.rules[team === 'A' ? 'sizeA' : 'sizeB']) { fail(ws, 'BAD_SLOT', 'Slot ngoài cấu hình đội'); return; }
    const occ = r.teams[team][slot];
    if (occ && occ !== p.id) { fail(ws, 'OCCUPIED', 'Slot đã có người'); return; }
    removeFromTeams(r, p.id);
    r.teams[team][slot] = p.id; p.team = team; p.slot = slot; p.ready = false;
    sendRoom(r);
    return;
  }
  if (m.t === 'team') {
    if (r.phase !== 'lobby') return;
    if (r.lockedSlots.has(p.id)) { fail(ws, 'SLOT_LOCKED', 'Slot của bạn đang bị khoá'); return; }
    const team = m.team === 'B' ? 'B' : 'A';
    if (p.team === team) return;
    removeFromTeams(r, p.id);
    if (!placeInTeam(r, p, team)) { r.teams[p.team][p.slot] = p.id; fail(ws, 'FULL', 'Đội đã đầy'); return; }
    p.ready = false; sendRoom(r);
    return;
  }
  if (m.t === 'map') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng đổi sân'); return; }
    if (r.phase !== 'lobby') { fail(ws, 'PHASE', 'Trận đã bắt đầu'); return; }
    const map = String(m.map || '');
    if (!mapIds.includes(map)) { fail(ws, 'BAD_MAP', 'Sân không hợp lệ'); return; }
    r.map = map; readyAll(r); sendRoom(r, 'Chủ phòng đổi sân — cần sẵn sàng lại');
    return;
  }
  if (m.t === 'rules') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng đổi luật'); return; }
    if (r.phase !== 'lobby') { fail(ws, 'PHASE', 'Trận đã bắt đầu'); return; }
    const next = sanitizeRules(Object.assign({}, r.rules, m.rules || {}));
    const c = countOf(r);
    if (c.A > next.sizeA || c.B > next.sizeB) { fail(ws, 'TOO_SMALL', 'Có người đang ở ngoài kích thước đội mới'); return; }
    r.rules = next;
    // dồn slot nếu cần
    for (const t of ['A', 'B']) {
      const limit = t === 'A' ? next.sizeA : next.sizeB;
      for (let i = limit; i < MAX_SLOTS; i++) {
        const id = r.teams[t][i];
        if (!id) continue;
        const pp = pById(r, id);
        r.teams[t][i] = null;
        if (pp) placeInTeam(r, pp, t);
      }
    }
    readyAll(r);
    sendRoom(r, 'Luật đã đổi — cần sẵn sàng lại');
    return;
  }
  if (m.t === 'lock') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng khoá phòng'); return; }
    r.locked = !!m.value; sendRoom(r, r.locked ? 'Phòng đã khoá' : 'Phòng đã mở');
    return;
  }
  if (m.t === 'lockslot') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng khoá slot'); return; }
    const target = pById(r, String(m.id || ''));
    if (!target) { fail(ws, 'NO_TARGET', 'Không tìm thấy người chơi'); return; }
    if (m.value) r.lockedSlots.add(target.id); else r.lockedSlots.delete(target.id);
    sendRoom(r, m.value ? 'Đã khoá slot ' + target.name : 'Đã mở khoá slot ' + target.name);
    return;
  }
  if (m.t === 'kick') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng kick'); return; }
    const target = pById(r, String(m.id || ''));
    if (!target || target.id === p.id) { fail(ws, 'NO_TARGET', 'Không tìm thấy người chơi'); return; }
    removeFromTeams(r, target.id);
    r.lockedSlots.delete(target.id);
    r.players.delete(target.id);
    if (target.ws) {
      target.ws.room = null; target.ws.player = null;
      send(target.ws, { t: 'kicked', code: r.code, msg: 'Bạn đã bị chủ phòng mời ra' });
    }
    sendRoom(r, target.name + ' đã bị mời ra');
    return;
  }
  if (m.t === 'host') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng chuyển quyền'); return; }
    const target = pById(r, String(m.id || ''));
    if (!target || target.isCpu) { fail(ws, 'NO_TARGET', 'Không tìm thấy người chơi'); return; }
    r.host = target.id; sendRoom(r, target.name + ' là chủ phòng mới');
    return;
  }
  if (m.t === 'cpu') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng thêm CPU'); return; }
    if (!r.rules.fillCpu) { fail(ws, 'NO_CPU', 'Bật "Bổ sung CPU" trước'); return; }
    const team = m.team === 'B' ? 'B' : 'A';
    const id = 'cpu' + (++r.cpuSeq);
    const cp = newPlayer(id, 'CPU ' + r.cpuSeq, team, 0, null);
    cp.isCpu = true; cp.ready = true;
    cp.char = charIds[(Math.random() * charIds.length) | 0];
    cp.weapon = 'none';
    if (!placeInTeam(r, cp, team)) { fail(ws, 'FULL', 'Đội đã đầy'); return; }
    r.players.set(id, cp); sendRoom(r, 'Đã thêm ' + cp.name);
    return;
  }
  if (m.t === 'start') {
    if (!host) { fail(ws, 'HOST', 'Chỉ chủ phòng bắt đầu'); return; }
    if (!canStart(r)) { fail(ws, 'NOT_READY', 'Chưa đủ người hoặc chưa sẵn sàng'); return; }
    beginMatch(r);
    return;
  }
  if (m.t === 'rematch') {
    if (r.phase !== 'result') { fail(ws, 'PHASE', 'Chưa kết thúc trận'); return; }
    p.rematch = !!m.value;
    sendRoom(r);
    const humans = [...r.players.values()].filter(x => !x.isCpu);
    if (humans.length && humans.every(x => x.rematch)) {
      r.score = { A: 0, B: 0 }; r.round = 1;
      beginMatch(r);
    }
    return;
  }
}

// ---------- bắt đầu trận ----------
function balanceHp(nOwn, nFoe) {
  if (!nOwn || !nFoe) return 1;
  return Math.max(1, Math.min(3.2, Math.pow(nFoe / nOwn, 0.8)));
}
function spawnX(team, slot, total) {
  const spread = total <= 1 ? 0 : (slot - (total - 1) / 2) * 104;
  return team === 'A' ? -(210 + spread) : (210 + spread);
}
function beginMatch(r) {
  // bổ sung CPU nếu host bật
  if (r.rules.fillCpu) {
    for (const t of ['A', 'B']) {
      const limit = t === 'A' ? r.rules.sizeA : r.rules.sizeB;
      for (let i = 0; i < limit; i++) {
        if (r.teams[t][i]) continue;
        const id = 'cpu' + (++r.cpuSeq);
        const cp = newPlayer(id, 'CPU ' + r.cpuSeq, t, i, null);
        cp.isCpu = true; cp.ready = true; cp.char = charIds[(Math.random() * charIds.length) | 0];
        r.teams[t][i] = id; r.players.set(id, cp);
      }
    }
  }
  r.phase = 'countdown'; r.countdown = 3;
  r.winnerTeam = null; r.tick = 0; r.projs = []; r.fields = []; r.events = []; r.evId = 0;
  const nA = r.teams.A.filter(Boolean).length, nB = r.teams.B.filter(Boolean).length;
  const hpA = balanceHp(nA, nB), hpB = balanceHp(nB, nA);
  r.startedAt = Date.now();
  for (const t of ['A', 'B']) {
    const ids = r.teams[t].filter(Boolean);
    ids.forEach((id, idx) => {
      const p = pById(r, id);
      if (!p) return;
      p.ready = false; p.rematch = false; p.buffer = []; p.lastSeq = 0; p.dmgDealt = 0;
      p.inp = { mx: 0, my: 0, block: false };
      p.lives = r.rules.lives;
      p.respawnT = 0;
      p.deadCounted = false;
      try {
        const f = new HA.Fighter(p.char, t === 'A' ? 0 : 1, !!p.isCpu);
        HA.applyWeapon(f, p.weapon || 'none');
        const mul = t === 'A' ? hpA : hpB;
        f.maxHp = Math.round(f.maxHp * mul);
        f.hp = f.maxHp;
        f.balance = mul;
        f.reset(spawnX(t, idx, ids.length), t === 'A' ? 1 : -1);
        f._opp = null;
        f.team = t; f.slotId = p.id;
        p.actor = f; p.maxHp = f.maxHp;
      } catch (e) {
        console.error('[beginMatch]', e.message);
      }
    });
  }
  broadcast(r, { t: 'start', room: roomPublic(r), loadout: loadoutOf(r) });
}

function loadoutOf(r) {
  return [...r.players.values()].filter(p => p.actor).map(p => ({
    id: p.id, pid: p.id, char: p.char, weapon: p.weapon, name: p.name, team: p.team,
    slot: p.slot, color: CHARS[p.char] ? CHARS[p.char].color : '#fff',
    hp: p.actor.maxHp, balance: p.actor.balance || 1, isCpu: !!p.isCpu
  }));
}

// ---------- combat ----------
function actorsOf(r) { return [...r.players.values()].filter(p => p.actor).map(p => p.actor); }
function aliveEnemies(r, f) { return actorsOf(r).filter(t => t !== f && t.team !== f.team && !t.dead); }
function nearestEnemy(r, f) {
  let best = null, bd = Infinity;
  for (const t of aliveEnemies(r, f)) {
    const d = Math.abs(t.x - f.x) + Math.abs(t.y - f.y) * 0.6;
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function hitboxOf(f, m) {
  const w = m.reach, h = m.hitH;
  const cx = f.x + f.facing * (m.reach * 0.5 + 10);
  const cy = f.y + (m.yOff || -70);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}
function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function activate(f, m, room) {
  if (m.proj) {
    const p = m.proj, n = p.count || 1;
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * (p.spread || 0.12);
      room.projs.push({
        x: f.x + f.facing * 46, y: f.y + (p.yOff || -66) + (p.ground ? 20 : 0),
        vx: f.facing * p.speed * Math.cos(spread), vy: p.ground ? 0 : Math.sin(spread) * p.speed * 0.5,
        r: p.r || 14, life: p.life || 1.2, dmg: p.dmg || 40, kind: p.kind || 'bolt',
        color: p.color || f.char.color, owner: f, ownerId: f.slotId, team: f.team,
        mv: m, pierce: !!p.pierce, hits: new Set(),
        delay: (p.interval ? i * p.interval / 60 : 0), ground: !!p.ground
      });
    }
  }
  if (m.aoe) {
    const a = m.aoe;
    room.fields.push({
      x: f.x + f.facing * (a.atX || 0), y: f.y + (a.atY || 0),
      r: a.r || 100, life: a.life || 0.5, max: a.life || 0.5,
      kind: a.kind || 'nova', owner: f, ownerId: f.slotId, team: f.team, mv: m, t: 0,
      delay: a.delay || 0, tick: a.tick || 0, tickT: 0, dmg: a.dmg || m.dmg, done: false
    });
  }
  if (m.buff) {
    const b = m.buff;
    f.buffs.atk = b.atk || 0; f.buffs.shield = b.shield || 0;
    f.buffs.speed = b.speed || 0; f.buffs.dodge = b.dodge || 0;
    f.buffs.counter = b.counter || 0; f.buffs.time = b.time || 3;
  }
}

function pushEvent(room, type, attacker, target, move, contact, res) {
  const dmg = (res && res.dmg) || (move && move.dmg) || 0;
  const sev = dmg >= 60 ? 'heavy' : dmg >= 30 ? 'medium' : 'light';
  room.events.push({
    id: ++room.evId,
    type: type === 'hit' ? (res && res.type === 'block' ? 'block' : res && res.type === 'parry' ? 'parry' : 'hit') : type,
    moveId: move ? move.name : '',
    attackerId: attacker ? attacker.slotId : '',
    targetId: target ? target.slotId : '',
    element: attacker ? attacker.char.element : '',
    weapon: attacker ? attacker.weaponId || 'none' : 'none',
    x: Math.round(contact ? contact.x : 0), y: Math.round(contact ? contact.y : 0),
    facing: attacker ? attacker.facing : 1,
    severity: sev, dmg: Math.round(dmg),
    seed: (room.evId * 2654435761 + room.tick) >>> 0,
    confirmed: true
  });
  if (room.events.length > 96) room.events.splice(0, room.events.length - 96);
}

function resolveHits(room) {
  const actors = actorsOf(room);
  for (const f of actors) {
    if (!f || f.dead || !f.move) continue;
    const m = f.move;
    if (m.type === 'shot' || m.type === 'aoe' || m.type === 'field' || m.type === 'buff') continue;
    if (f.moveFrame < m.startup || f.moveFrame > m.startup + m.active) continue;
    const hb = hitboxOf(f, m);
    for (const t of actors) {
      if (!t || t === f || t.dead) continue;
      if (!room.rules.friendlyFire && t.team === f.team) continue;
      if (!aabb(hb, t.hurtbox())) continue;
      let idx = 0;
      if (m.hits > 1) idx = Math.floor((f.moveFrame - m.startup) / Math.max(2, m.interval || 8));
      if (idx >= (m.hits || 1)) continue;
      const key = t.slotId + ':' + idx;
      if (f.hitTargets.has(key)) continue;
      f.hitTargets.add(key);
      const contact = { x: hb.x + hb.w * 0.5, y: hb.y + hb.h * 0.45 };
      const res = t.takeHit(m, f, contact);
      if (res.type === 'miss') continue;
      pushEvent(room, res.type, f, t, m, contact, res);
      if (res.type === 'hit') f.hitConfirmed = true;
      if (t.dead) onActorDead(room, t);
    }
  }
}
function onActorDead(room, f) {
  const p = room.players.get(f.slotId);
  if (!p) return;
  if (p.deadCounted) return;
  p.deadCounted = true;
  if ((p.lives || 1) > 1) {
    p.lives--;
    p.respawnT = 2.6;
  } else {
    p.lives = 0;
  }
  pushEvent(room, 'ko', f, null, null, { x: f.x, y: -80 }, { dmg: 0 });
}
function updateProjs(room, dt) {
  for (let i = room.projs.length - 1; i >= 0; i--) {
    const p = room.projs[i];
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.ground) p.y = -18;
    if (p.life <= 0) { room.projs.splice(i, 1); continue; }
    let removed = false;
    for (const t of actorsOf(room)) {
      if (!t || t === p.owner || t.dead || p.hits.has(t.slotId)) continue;
      if (!room.rules.friendlyFire && t.team === p.team) continue;
      const h = t.hurtbox();
      if (p.x > h.x - p.r && p.x < h.x + h.w + p.r && p.y > h.y - p.r && p.y < h.y + h.h + p.r) {
        p.hits.add(t.slotId);
        const mv = Object.assign({}, p.mv, { dmg: p.dmg });
        const contact = { x: p.x, y: p.y };
        const res = t.takeHit(mv, p.owner, contact);
        if (res.type !== 'miss') pushEvent(room, res.type, p.owner, t, mv, contact, res);
        if (t.dead) onActorDead(room, t);
        if (!p.pierce) { removed = true; break; }
      }
    }
    if (removed || Math.abs(p.x) > 1200) room.projs.splice(i, 1);
  }
}
function updateFields(room, dt) {
  for (let i = room.fields.length - 1; i >= 0; i--) {
    const f = room.fields[i];
    f.t += dt; f.life -= dt;
    if (f.life <= 0) { room.fields.splice(i, 1); continue; }
    if (f.t < f.delay) continue;
    const hit = () => {
      for (const t of actorsOf(room)) {
        if (!t || t === f.owner || t.dead) continue;
        if (!room.rules.friendlyFire && t.team === f.team) continue;
        if (Math.hypot(t.x - f.x, (t.y - 55) - (f.y - 40)) < f.r + 26) {
          const mv = Object.assign({}, f.mv, { dmg: f.dmg });
          const contact = { x: t.x, y: t.y - 60 };
          const res = t.takeHit(mv, f.owner, contact);
          if (res.type !== 'miss') pushEvent(room, res.type, f.owner, t, mv, contact, res);
          if (t.dead) onActorDead(room, t);
        }
      }
    };
    if (f.tick > 0) { f.tickT -= dt; if (f.tickT <= 0) { f.tickT = f.tick; hit(); } }
    else if (!f.done) { f.done = true; hit(); }
  }
}

function cpuInput(p, r, dt) {
  const f = p.actor;
  const t = nearestEnemy(r, f);
  p.cpuT = (p.cpuT || 0) - dt;
  if (!t) { p.inp.mx = 0; p.inp.my = 0; p.inp.block = false; return; }
  const dx = t.x - f.x, dy = t.y - f.y;
  p.inp.mx = Math.abs(dx) > 78 ? Math.sign(dx) : 0;
  p.inp.my = 0;
  p.inp.block = false;
  if (p.cpuT <= 0) {
    p.cpuT = 0.35 + Math.random() * 0.55;
    const dist = Math.abs(dx);
    if (dist < 110) {
      const roll = Math.random();
      if (roll < 0.55) p.buffer.push({ a: 'attack', ttl: 0.5 });
      else if (roll < 0.78) p.buffer.push({ a: 's1', ttl: 0.5 });
      else if (roll < 0.9 && f.energy >= 50) p.buffer.push({ a: 's2', ttl: 0.5 });
      else if (f.energy >= 100) p.buffer.push({ a: 'ult', ttl: 0.5 });
    } else if (dist > 260 && Math.random() < 0.25) {
      p.buffer.push({ a: 'dash', ttl: 0.5 });
    }
    if (dy < -60 && Math.random() < 0.4) p.buffer.push({ a: 'jump', ttl: 0.5 });
  }
}

function tickRoom(r, dt) {
  if (r.phase === 'countdown') {
    r.countdown -= dt;
    if (r.countdown <= 0) { r.countdown = 0; r.phase = 'fight'; r.tick = 0; broadcast(r, { t: 'fight' }); }
    return;
  }
  if (r.phase === 'roundend') {
    r.countdown -= dt;
    if (r.countdown <= 0) nextRound(r);
    return;
  }
  if (r.phase !== 'fight') return;

  const stage = { width: 1800, platforms: (MAPS[r.map] && MAPS[r.map].platforms) || [] };
  const actors = actorsOf(r);
  for (const p of r.players.values()) {
    const f = p.actor;
    if (!f) continue;
    if (f.dead) {
      if (p.lives > 0 && p.respawnT > 0) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) respawn(p, r);
      }
      continue;
    }
    // input buffer
    for (let k = p.buffer.length - 1; k >= 0; k--) { p.buffer[k].ttl -= dt; if (p.buffer[k].ttl <= 0) p.buffer.splice(k, 1); }
    if (p.isCpu) cpuInput(p, r, dt);
    let act = null;
    for (let k = 0; k < p.buffer.length; k++) {
      const a = p.buffer[k].a;
      const kind = a === 'attack' ? 'string' : a === 'ult' ? 'ult' : a === 'combo' ? 'combo' : (a === 's1' || a === 's2' || a === 's3') ? 'skill' : 'other';
      if (kind === 'other' || !f.move || f.canCancel(kind)) { act = a; p.buffer.splice(k, 1); break; }
    }
    f.cmd = { mx: p.inp.mx, my: p.inp.my, block: p.inp.block, press: {} };
    if (act === 'attack') { f.cmd.press.attack = true; f.cmd.press.attackDir = p.inp.my < -0.4 ? 'up' : p.inp.my > 0.4 ? 'down' : p.inp.mx * f.facing > 0.4 ? 'fwd' : 'n'; }
    else if (act === 's1' || act === 's2' || act === 's3') { f.cmd.press[act] = true; f.cmd.press[act + 'Dir'] = p.inp.my < -0.4 ? 'up' : p.inp.my > 0.4 ? 'down' : p.inp.mx * f.facing > 0.4 ? 'fwd' : 'n'; }
    else if (act === 'ult') { f.cmd.press.ult = true; f.cmd.press.ultDir = p.inp.my < -0.4 ? 'up' : p.inp.my > 0.4 ? 'down' : 'n'; }
    else if (act === 'combo') { f.cmd.press.combo = true; }
    else if (act === 'jump') { f.cmd.press.jump = true; }
    else if (act === 'dash') { f.cmd.press.dash = true; }
    const opp = nearestEnemy(r, f);
    f._opp = opp;
    if (opp && !f.move && f.hitstun <= 0) {
      const want = opp.x >= f.x ? 1 : -1;
      if (f.facing !== want) f.facing = want;
    }
    f.update(dt, stage);
    if (f.move && f._actFor !== f.move && f.moveFrame >= f.move.startup) { f._actFor = f.move; activate(f, f.move, r); }
    p.dmgDealt = f.dmgDealt;
    if (f.dead) onActorDead(r, f);
  }

  // tách thân giữa các actor còn sống
  const live = actors.filter(f => !f.dead);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, min = 46;
      if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 90) {
        const push = (min - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
        a.x -= push; b.x += push;
      }
    }
  }
  resolveHits(r);
  updateProjs(r, dt);
  updateFields(r, dt);
  r.tick++;

  const snapEvery = actors.length > 4 ? 3 : 2;
  if (r.tick % snapEvery === 0) broadcast(r, snapshot(r));
  if (r.rules.timeLimit && r.tick >= r.rules.timeLimit * 60) endRound(r, 'time');
  else checkRoundEnd(r);
}

function respawn(p, r) {
  const f = p.actor;
  const ids = r.teams[p.team].filter(Boolean);
  const idx = Math.max(0, ids.indexOf(p.id));
  f.reset(spawnX(p.team, idx, ids.length), p.team === 'A' ? 1 : -1);
  f.dead = false;
  p.respawnT = 0;
  p.deadCounted = false;
  broadcast(r, { t: 'respawn', pid: p.id, x: f.x, y: f.y });
}

function teamAlive(r, team) {
  return [...r.players.values()].filter(p => p.team === team && p.actor && (!p.actor.dead || (p.lives || 0) > 0)).length;
}
function checkRoundEnd(r) {
  if (r.phase !== 'fight') return;
  const a = teamAlive(r, 'A'), b = teamAlive(r, 'B');
  if (a > 0 && b > 0) return;
  endRound(r, 'ko');
}
function endRound(r, reason) {
  if (r.phase !== 'fight') return;
  let winner = null;
  if (reason === 'ko') {
    const a = teamAlive(r, 'A'), b = teamAlive(r, 'B');
    winner = a > 0 ? 'A' : b > 0 ? 'B' : null;
  } else {
    let ha = 0, hb = 0;
    for (const p of r.players.values()) {
      if (!p.actor) continue;
      const ratio = Math.max(0, p.actor.hp) / Math.max(1, p.actor.maxHp);
      if (p.team === 'A') ha += ratio; else hb += ratio;
    }
    winner = Math.abs(ha - hb) < 0.02 ? null : (ha > hb ? 'A' : 'B');
  }
  if (winner) r.score[winner]++;
  r.winnerTeam = winner;
  r.lastRound = { winner, reason };
  const need = Math.ceil(r.rules.bestOf / 2);
  const matchOver = r.score.A >= need || r.score.B >= need;
  r.phase = matchOver ? 'result' : 'roundend';
  r.countdown = 3.2;
  broadcast(r, {
    t: 'round', winner, reason, score: { A: r.score.A, B: r.score.B },
    matchOver, room: roomPublic(r), stats: statsOf(r), snapshot: snapshot(r)
  });
  if (matchOver) {
    r.lastResult = {
      winnerTeam: r.score.A === r.score.B ? null : (r.score.A > r.score.B ? 'A' : 'B'),
      score: { A: r.score.A, B: r.score.B }, stats: statsOf(r), room: roomPublic(r), reason
    };
    broadcast(r, Object.assign({ t: 'result' }, r.lastResult));
  }
}
function nextRound(r) {
  r.round++;
  r.phase = 'countdown'; r.countdown = 3;
  r.winnerTeam = null; r.tick = 0; r.projs = []; r.fields = []; r.events = []; r.evId = 0;
  for (const p of r.players.values()) {
    if (!p.actor) continue;
    p.lives = r.rules.lives;
    p.respawnT = 0;
    p.deadCounted = false;
    p.buffer = []; p.lastSeq = 0;
    const ids = r.teams[p.team].filter(Boolean);
    const idx = Math.max(0, ids.indexOf(p.id));
    p.actor.reset(spawnX(p.team, idx, ids.length), p.team === 'A' ? 1 : -1);
    p.actor.balance = p.actor.balance || 1;
  }
  broadcast(r, { t: 'roundstart', round: r.round, room: roomPublic(r) });
}
function statsOf(r) {
  return [...r.players.values()].filter(p => p.actor).map(p => ({
    id: p.id, name: p.name, team: p.team, char: p.char, weapon: p.weapon,
    dmg: Math.round(p.dmgDealt || 0), hp: Math.max(0, Math.round(p.actor.hp)),
    maxHp: p.actor.maxHp, combo: p.actor.maxCombo || 0, isCpu: !!p.isCpu
  }));
}
function snapshot(r) {
  return {
    t: 'snap', code: r.code, phase: r.phase, tick: r.tick, round: r.round,
    score: { A: r.score.A, B: r.score.B },
    ev: r.events.splice(0),
    time: r.rules.timeLimit ? Math.max(0, r.rules.timeLimit - r.tick / 60) : 0,
    host: r.host,
    p: [...r.players.values()].filter(p => p.actor).map(p => {
      const f = p.actor;
      return {
        id: p.id, team: p.team, x: Math.round(f.x), y: Math.round(f.y), facing: f.facing, ack: p.lastSeq,
        hp: Math.max(0, Math.round(f.hp)), maxHp: f.maxHp, energy: Math.round(f.energy),
        state: f.state, blocking: !!f.blocking, hitstun: +f.hitstun.toFixed(2),
        combo: f.combo, dmg: Math.round(p.dmgDealt), dead: !!f.dead,
        lives: p.lives || 0, respawn: +Math.max(0, p.respawnT || 0).toFixed(1),
        move: f.move ? { name: f.move.name, pose: f.move.pose, type: f.move.type, startup: f.move.startup, active: f.move.active, recovery: f.move.recovery } : null,
        frame: f.move ? +f.moveFrame.toFixed(1) : 0,
        cds: { S1: +f.cds.S1.toFixed(2), S2: +f.cds.S2.toFixed(2), S3: +f.cds.S3.toFixed(2), ULT: +f.cds.ULT.toFixed(2), COMBO: +f.cds.COMBO.toFixed(2) },
        weapon: p.weapon, char: p.char, buf: p.buffer.length,
        buffs: { shield: f.buffs.shield > 0, atk: f.buffs.atk > 0, time: +f.buffs.time.toFixed(1) }
      };
    })
  };
}
function sendSnapshot(r, ws) { send(ws, snapshot(r)); }

// =====================================================================
//  PHÒNG BÀN CỜ
// =====================================================================
const boardRooms = new Map();

function firstSideOf(game) { return game === 'xiangqi' ? 'r' : game === 'chess' ? 'w' : 'b'; }
function sideForSeat(br, seat) {
  const first = br.firstSide || firstSideOf(br.game);
  if (seat === 0) return first;
  return BOARD.other(first, br.game);
}
function boardPublic(br) {
  return {
    code: br.code, game: br.game, turn: br.st.turn, status: br.st.status,
    winner: br.st.winner, moves: br.moves.length, round: br.round,
    firstSide: br.firstSide,
    seats: br.players.map(p => !!p), count: br.players.filter(Boolean).length,
    sides: [sideForSeat(br, 0), sideForSeat(br, 1)],
    drawOffer: br.drawOffer, undoOffer: br.undoOffer, rematch: br.rematch,
    last: br.moves.slice(-1)[0] || null
  };
}
function boardSend(ws, o) { send(ws, Object.assign({ t: 'bState' }, o)); }
function boardBroadcast(br, o) { for (const p of br.players) if (p) boardSend(p, o); }
function boardLeave(ws, voluntary) {
  const br = ws.boardRoom; if (!br) return;
  const i = br.players.indexOf(ws);
  if (i >= 0) br.players[i] = null;
  ws.boardRoom = null; ws.boardSeat = -1; ws.boardToken = null;
  boardBroadcast(br, { code: br.code, kind: 'room', room: boardPublic(br), note: voluntary ? 'Có người rời phòng' : 'Đối thủ mất kết nối' });
  if (!br.players.some(Boolean)) boardRooms.delete(br.code);
}
function boardHandle(ws, m) {
  if (!BOARD) { fail(ws, 'NO_BOARD', 'Không nạp được luật bàn cờ'); return; }
  if (m.t === 'bCreate') {
    if (ws.boardRoom) { fail(ws, 'IN_ROOM', 'Đang ở phòng cờ'); return; }
    const game = String(m.game || 'xiangqi');
    if (!['xiangqi', 'chess', 'othello'].includes(game)) { fail(ws, 'BAD_GAME', 'Môn cờ không hợp lệ'); return; }
    const want = String(m.side || '');
    const base = firstSideOf(game);
    // 'second' = đi sau; hoặc truyền thẳng màu ('b'/'w'/'r')
    let first = base;
    if (want === 'second') first = BOARD.other(base, game);
    else if (want === 'first') first = base;
    else if (want === 'b' || want === 'w' || want === 'r') first = want;
    const code = newCode(new Map([...rooms, ...boardRooms]));
    const br = {
      code, game, st: BOARD.createGame(game), players: [ws, null],
      tokens: [token(), null], firstSide: first, moves: [], round: 1,
      drawOffer: -1, undoOffer: -1, rematch: [false, false], lastActive: Date.now()
    };
    boardRooms.set(code, br);
    ws.boardRoom = br; ws.boardSeat = 0; ws.boardToken = br.tokens[0];
    boardSend(ws, { code, kind: 'joined', seat: 0, token: ws.boardToken, room: boardPublic(br), state: br.st, moves: br.moves });
    return;
  }
  if (m.t === 'bJoin') {
    if (ws.boardRoom) { fail(ws, 'IN_ROOM', 'Đang ở phòng cờ'); return; }
    const code = String(m.code || '').toUpperCase().trim();
    const br = boardRooms.get(code);
    if (!br) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng'); return; }
    if (br.players[1]) { fail(ws, 'FULL', 'Phòng đầy'); return; }
    br.players[1] = ws; br.lastActive = Date.now();
    ws.boardRoom = br; ws.boardSeat = 1; ws.boardToken = br.tokens[1];
    boardSend(ws, { code, kind: 'joined', seat: 1, token: ws.boardToken, room: boardPublic(br), state: br.st, moves: br.moves });
    boardBroadcast(br, { code, kind: 'room', room: boardPublic(br), note: 'Đã có người chơi thứ hai' });
    return;
  }
  if (m.t === 'bReconnect') {
    const code = String(m.code || '').toUpperCase().trim();
    const br = boardRooms.get(code);
    if (!br) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng'); return; }
    const seat = br.tokens.findIndex(t => t === m.token);
    if (seat < 0) { fail(ws, 'BAD_TOKEN', 'Phiên không hợp lệ'); return; }
    br.players[seat] = ws; br.lastActive = Date.now();
    ws.boardRoom = br; ws.boardSeat = seat; ws.boardToken = br.tokens[seat];
    boardSend(ws, { code, kind: 'joined', seat, token: ws.boardToken, room: boardPublic(br), state: br.st, moves: br.moves, resume: true });
    return;
  }
  if (m.t === 'bLeave') { boardLeave(ws, true); return; }
  const br = ws.boardRoom;
  if (!br) { fail(ws, 'NO_ROOM', 'Chưa vào phòng cờ'); return; }
  br.lastActive = Date.now();
  const seat = ws.boardSeat;

  if (m.t === 'bMove') {
    if (br.st.status !== 'playing') { fail(ws, 'DONE', 'Ván đã kết thúc'); return; }
    if (br.players.filter(Boolean).length < 2) { fail(ws, 'WAIT', 'Chờ đối thủ vào phòng'); return; }
    const side = sideForSeat(br, seat);
    if (br.st.turn !== side) { fail(ws, 'TURN', 'Chưa đến lượt bạn'); return; }
    const mv = m.mv;
    if (!mv || ![mv.x, mv.y, mv.x2, mv.y2].every(Number.isInteger)) { fail(ws, 'BAD_MOVE', 'Nước đi không hợp lệ'); return; }
    if (mv.x < 0 || mv.y < 0 || mv.x2 < 0 || mv.y2 < 0 || mv.x >= br.st.w || mv.y >= br.st.h || mv.x2 >= br.st.w || mv.y2 >= br.st.h) {
      fail(ws, 'BAD_MOVE', 'Nước đi ngoài bàn'); return;
    }
    const info = BOARD.applyMove(br.st, { x: mv.x, y: mv.y, x2: mv.x2, y2: mv.y2, promoTo: ['q', 'r', 'b', 'n'].includes(mv.promoTo) ? mv.promoTo : 'q' });
    if (!info) { fail(ws, 'ILLEGAL', 'Nước đi không đúng luật'); return; }
    br.moves.push({ n: br.moves.length + 1, side: info.side, from: [info.fromX, info.fromY], to: [info.x, info.y], cap: !!info.captured, special: info.special || '' });
    br.drawOffer = -1; br.undoOffer = -1;
    boardBroadcast(br, { code: br.code, kind: 'move', state: br.st, info, room: boardPublic(br), moves: br.moves });
    return;
  }
  if (m.t === 'bNew' || m.t === 'bRematch') {
    if (m.t === 'bRematch') {
      if (br.st.status === 'playing') { fail(ws, 'PLAYING', 'Ván chưa kết thúc'); return; }
      br.rematch[seat] = true;
      const other = br.rematch[1 - seat];
      if (!other) { boardBroadcast(br, { code: br.code, kind: 'room', room: boardPublic(br), note: 'Đã xin đấu lại — chờ đối thủ' }); return; }
    } else if (br.players.filter(Boolean).length < 2) {
      fail(ws, 'WAIT', 'Chờ đối thủ'); return;
    }
    br.st = BOARD.createGame(br.game);
    br.moves = []; br.round++; br.drawOffer = -1; br.undoOffer = -1; br.rematch = [false, false];
    br.firstSide = BOARD.other(br.firstSide || firstSideOf(br.game), br.game);
    boardBroadcast(br, { code: br.code, kind: 'new', state: br.st, room: boardPublic(br), moves: br.moves, note: 'Ván mới' });
    return;
  }
  if (m.t === 'bUndoReq') {
    if (br.st.status === 'playing' && !br.moves.length) { fail(ws, 'NO_MOVE', 'Chưa có nước nào'); return; }
    br.undoOffer = seat;
    boardBroadcast(br, { code: br.code, kind: 'offer', room: boardPublic(br), note: (seat === 0 ? 'Đối thủ' : 'Đối thủ') + ' xin đi lại' });
    return;
  }
  if (m.t === 'bUndoAns') {
    if (br.undoOffer !== 1 - seat) { fail(ws, 'NO_OFFER', 'Không có yêu cầu đi lại'); return; }
    if (m.ok) {
      const plies = br.game === 'othello' ? 1 : 2;
      for (let i = 0; i < plies && br.st.hist.length; i++) { BOARD.undo(br.st); br.moves.pop(); }
      boardBroadcast(br, { code: br.code, kind: 'move', state: br.st, info: null, room: boardPublic(br), moves: br.moves, note: 'Đã đi lại' });
    } else {
      boardBroadcast(br, { code: br.code, kind: 'room', room: boardPublic(br), note: 'Đối thủ từ chối đi lại' });
    }
    br.undoOffer = -1;
    return;
  }
  if (m.t === 'bDrawOffer') {
    if (br.st.status !== 'playing') return;
    br.drawOffer = seat;
    boardBroadcast(br, { code: br.code, kind: 'offer', room: boardPublic(br), note: 'Đối thủ xin hoà' });
    return;
  }
  if (m.t === 'bDrawAns') {
    if (br.drawOffer !== 1 - seat) { fail(ws, 'NO_OFFER', 'Không có yêu cầu hoà'); return; }
    if (m.ok) {
      br.st.status = 'draw'; br.st.winner = null;
      boardBroadcast(br, { code: br.code, kind: 'move', state: br.st, info: null, room: boardPublic(br), moves: br.moves, note: 'Hai bên đồng ý hoà' });
    } else {
      boardBroadcast(br, { code: br.code, kind: 'room', room: boardPublic(br), note: 'Đối thủ từ chối hoà' });
    }
    br.drawOffer = -1;
    return;
  }
  if (m.t === 'bResign') {
    if (br.st.status !== 'playing') { fail(ws, 'DONE', 'Ván đã kết thúc'); return; }
    br.st.status = 'win';
    br.st.winner = BOARD.other(sideForSeat(br, seat), br.game);
    boardBroadcast(br, { code: br.code, kind: 'move', state: br.st, info: null, room: boardPublic(br), moves: br.moves, note: 'Đầu hàng' });
    return;
  }
  if (m.t === 'bSwap') {
    if (br.moves.length) { fail(ws, 'MOVED', 'Đã đi nước đầu, không đổi bên được'); return; }
    br.firstSide = BOARD.other(br.firstSide || firstSideOf(br.game), br.game);
    boardBroadcast(br, { code: br.code, kind: 'room', room: boardPublic(br), note: 'Đã đổi bên' });
    return;
  }
}

// =====================================================================
//  ROUTER
// =====================================================================
function safeObj(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
  for (const k of Object.keys(o)) if (k === '__proto__' || k === 'constructor' || k === 'prototype') return false;
  return true;
}

function handle(ws, m) {
  if (!safeObj(m)) return;
  const now = Date.now();
  if (now - ws.rateT > 1000) { ws.rate = 0; ws.rateT = now; }
  if (++ws.rate > 300) { fail(ws, 'RATE', 'Gửi quá nhanh'); return; }
  ws.lastSeen = now;

  if (m.t === 'ping') { send(ws, { t: 'pong', ts: m.ts || 0, srv: now }); return; }
  if (m.t === 'lat') { if (ws.player) ws.player.ping = clamp(num(m.ms) | 0, 0, 999); return; }
  if (m.t === 'hello') { send(ws, { t: 'hello', id: ws.id, srv: now }); return; }
  if (m.t === 'rooms') {
    send(ws, {
      t: 'roomlist',
      rooms: [...rooms.values()].filter(r => r.phase === 'lobby' && !r.locked).slice(0, 30).map(r => ({
        code: r.code, map: r.map, count: countOf(r), capacity: r.rules.sizeA + r.rules.sizeB,
        mode: r.rules.sizeA + 'v' + r.rules.sizeB
      }))
    });
    return;
  }
  if (typeof m.t === 'string' && m.t.charAt(0) === 'b') { boardHandle(ws, m); return; }

  if (m.t === 'create') { createRoom(ws, m); return; }
  if (m.t === 'join') { joinRoom(ws, m); return; }
  if (m.t === 'reconnect') { reconnectRoom(ws, m); return; }

  const r = ws.room, p = ws.player;
  if (!r || !p) { fail(ws, 'NO_ROOM', 'Chưa vào phòng'); return; }
  r.lastActive = now;

  if (m.t === 'leave') { leaveRoom(ws, true); return; }
  if (m.t === 'input') {
    if (r.phase !== 'fight') return;
    const seq = Number(m.seq) | 0;
    if (seq <= p.lastSeq) return;
    p.lastSeq = seq;
    p.inp.mx = clamp(num(m.mx), -1, 1);
    p.inp.my = clamp(num(m.my), -1, 1);
    p.inp.block = !!m.block;
    const a = typeof m.a === 'string' ? m.a : '';
    const acts = ['attack', 's1', 's2', 's3', 'ult', 'combo', 'jump', 'dash'];
    if (a && acts.includes(a) && p.buffer.length < 6) p.buffer.push({ a, ttl: 0.6 });
    return;
  }
  if (m.t === 'sync') { sendSnapshot(r, ws); return; }
  handleLobby(ws, r, p, m);
}

function onDisconnect(ws) {
  if (ws.boardRoom) boardLeave(ws, false);
  if (ws.room) leaveRoom(ws, false);
}

// =====================================================================
//  LOOP
// =====================================================================
let lastLoop = Date.now();
setInterval(() => {
  const now = Date.now();
  let dt = (now - lastLoop) / 1000;
  lastLoop = now;
  if (dt > 0.1) dt = 0.1;

  for (const [code, r] of rooms) {
    if (now - r.lastActive > ROOM_TTL) { rooms.delete(code); continue; }
    // reconnect grace
    for (const p of [...r.players.values()]) {
      if (p.isCpu) continue;
      if (!p.ws && p.disconnectedAt && now - p.disconnectedAt > RECONNECT_GRACE) {
        removeFromTeams(r, p.id);
        r.lockedSlots.delete(p.id);
        r.players.delete(p.id);
        if (p.actor) { p.actor.dead = true; p.actor.hp = 0; }
        if (r.host === p.id) {
          const next = [...r.players.values()].find(x => !x.isCpu);
          r.host = next ? next.id : '';
        }
        if (r.phase === 'fight') checkRoundEnd(r);
        sendRoom(r, p.name + ' đã bị loại do mất kết nối quá lâu');
      }
    }
    if (r.players.size === 0) { rooms.delete(code); continue; }
    tickRoom(r, dt);
  }

  for (const [code, br] of boardRooms) {
    if (now - br.lastActive > ROOM_TTL) boardRooms.delete(code);
  }
}, TICK);

setInterval(() => {
  const now = Date.now();
  for (const ws of [...sockets]) if (now - ws.lastSeen > HEARTBEAT_MS * 3) closeWs(ws);
  for (const ws of sockets) if (now - ws.lastSeen > HEARTBEAT_MS) send(ws, { t: 'ping' });
}, HEARTBEAT_MS / 2);

function shutdown(signal) {
  console.log('[shutdown] ' + signal);
  for (const ws of [...sockets]) send(ws, { t: 'server', msg: 'Máy chủ đang bảo trì. Vui lòng tạo phòng mới.' });
  setTimeout(() => {
    for (const ws of [...sockets]) { try { ws.socket.destroy(); } catch (e) { /* ignore */ } }
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  }, 300);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(PORT, () => {
  console.log(`Hustle Arena server v2 on :${PORT}  /health  /rooms  ws://localhost:${PORT}/ws`);
  console.log(`  chars=${charIds.length} weapons=${weaponIds.length} maps=${mapIds.length} board=${BOARD ? 'ok' : 'missing'}`);
  if (!ALLOWED_ORIGINS.length) console.log('  [warn] ALLOWED_ORIGINS trống → cho phép mọi origin (chỉ dev; production sẽ từ chối khởi động)');
  else console.log('  origin allowlist: ' + ALLOWED_ORIGINS.join(', '));
  console.log('  debug /room: ' + (DEBUG_ENDPOINTS ? (ADMIN_SECRET ? 'on (admin secret)' : 'off (thiếu ADMIN_SECRET)') : 'off'));
});
