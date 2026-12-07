/* Hustle Arena — server.js — authoritative 1v1 room server.
 * Không dependency. Dùng lại đúng data.js + fighter.js của client (vm) để luật combat
 * giống offline: startup/active/recovery, hitbox, block/parry, combo scaling, cooldown.
 * Chạy: node server.js   (PORT mặc định 8787)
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
const ROOM_TTL = 30 * 60 * 1000;
const RECONNECT_GRACE = 30 * 1000;
const MAX_MSG = 4096;
const HEARTBEAT_MS = 15000;

// ---------- nạp data.js + fighter.js để dùng chung luật ----------
let HA = {};
try {
  const noop = () => {};
  const FX = new Proxy({ quality: 0, parts: [], rings: [], arcs: [], texts: [], ghosts: [] }, {
    get(t, k) { return k in t ? t[k] : noop; }
  });
  const ctx = {
    window: { HA: { FX, Audio: { sfx: noop } } },
    Math, Date, Object, Array, Set, Map, JSON, console, performance, parseInt, parseFloat, isNaN
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8'), ctx);
  HA = ctx.window.HA;
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'fighter.js'), 'utf8'), ctx);
  HA = ctx.window.HA;
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'board.js'), 'utf8'), ctx);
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

// ---------- WebSocket tối giản ----------
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const sockets = [];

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
    if (op === 9) { try { ws.socket.write(Buffer.concat([Buffer.from([0x8a, len]), data])); } catch (e) {} continue; }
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
  const i = sockets.indexOf(ws);
  if (i >= 0) sockets.splice(i, 1);
  onDisconnect(ws);
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, boardRooms: boardRooms.size, sockets: sockets.length, chars: charIds.length, weapons: weaponIds.length }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Hustle Arena online server. /health');
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const ws = { socket, readyState: 1, buf: Buffer.alloc(0), room: null, token: null, seat: -1,
    lastSeen: Date.now(), rate: 0, rateT: Date.now() };
  sockets.push(ws);
  socket.on('data', c => { ws.lastSeen = Date.now(); parseFrames(ws, c); });
  socket.on('close', () => closeWs(ws));
  socket.on('error', () => closeWs(ws));
});

// ---------- phòng ----------
const rooms = new Map();

function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = ''; for (let i = 0; i < CODE_LEN; i++) c += A[(Math.random() * A.length) | 0]; } while (rooms.has(c));
  return c;
}
function cleanName(v, fb) {
  return String(v == null ? fb : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || fb;
}
function roomPublic(r) {
  // KHÔNG đưa token vào broadcast
  return {
    code: r.code, phase: r.phase, host: r.host, map: r.map,
    countdown: Math.ceil(r.countdown), winner: r.winner,
    p: r.players.map(p => p ? {
      name: p.name, char: p.char, weapon: p.weapon, ready: p.ready, connected: !!p.ws,
      rematch: p.rematch
    } : null)
  };
}
function broadcast(r, obj) { for (const p of r.players) if (p && p.ws) send(p.ws, obj); }
function otherSeat(s) { return s === 0 ? 1 : 0; }

function fail(ws, code, msg) { send(ws, { t: 'error', code, msg }); }

function newPlayer(ws, token, name, seat) {
  return {
    ws, token, name, seat, char: null, weapon: 'none', ready: false, rematch: false,
    f: null, inp: { mx: 0, my: 0, block: false }, buffer: [], lastSeq: 0,
    dmgDealt: 0, disconnectedAt: 0
  };
}

function makeRoom(ws, name) {
  const code = newCode();
  const token = crypto.randomBytes(8).toString('hex');
  const r = {
    code, phase: 'lobby', host: 0, map: 'rooftop', countdown: 0, winner: -1,
    tick: 0, lastActive: Date.now(), players: [null, null], projs: [], fields: []
  };
  r.players[0] = newPlayer(ws, token, cleanName(name, 'P1'), 0);
  ws.room = r; ws.seat = 0; ws.token = token;
  rooms.set(code, r);
  return { r, token };
}

function joinRoom(ws, m) {
  const code = String(m.code || '').toUpperCase().trim();
  const r = rooms.get(code);
  if (!r) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng'); return; }
  // chỗ trống hoặc slot đang chờ reconnect
  let seat = -1;
  if (!r.players[0] || (!r.players[0].ws && r.players[0].disconnectedAt)) seat = 0;
  else if (!r.players[1] || (!r.players[1].ws && r.players[1].disconnectedAt)) seat = 1;
  if (seat < 0) { fail(ws, 'FULL', 'Phòng đã đầy'); return; }
  if (r.players[seat] && r.players[seat].ws) { fail(ws, 'FULL', 'Phòng đã đầy'); return; }
  const token = crypto.randomBytes(8).toString('hex');
  r.players[seat] = newPlayer(ws, token, cleanName(m.name, seat === 0 ? 'P1' : 'P2'), seat);
  ws.room = r; ws.seat = seat; ws.token = token;
  r.lastActive = Date.now();
  send(ws, { t: 'joined', code, seat, token, room: roomPublic(r) });
  broadcast(r, { t: 'room', room: roomPublic(r), note: 'Đã có người vào phòng' });
}


// ---------- phòng bàn cờ (server-authoritative) ----------
const boardRooms = new Map();
function boardCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = ''; for (let i = 0; i < CODE_LEN; i++) c += A[(Math.random() * A.length) | 0]; } while (rooms.has(c) || boardRooms.has(c));
  return c;
}
function boardPublic(br) {
  return {
    code: br.code, game: br.game, turn: br.st.turn, status: br.st.status,
    winner: br.st.winner, moves: br.st.hist.length,
    seats: br.players.map(p => !!p), count: br.players.filter(Boolean).length
  };
}
function boardSend(ws, o) { send(ws, Object.assign({ t: 'bState' }, o)); }
function boardBroadcast(br, o) { for (const p of br.players) if (p) boardSend(p, o); }
function boardLeave(ws) {
  const br = ws.boardRoom; if (!br) return;
  const i = br.players.indexOf(ws);
  if (i >= 0) br.players[i] = null;
  ws.boardRoom = null; ws.boardSeat = -1; ws.boardToken = null;
  boardBroadcast(br, { code: br.code, kind: 'room', room: boardPublic(br), note: 'Có người rời phòng' });
  if (!br.players.some(Boolean)) boardRooms.delete(br.code);
}
function handleBoard(ws, m) {
  if (!BOARD) { fail(ws, 'NO_BOARD', 'Không nạp được luật bàn cờ'); return; }
  if (m.t === 'bCreate') {
    if (ws.boardRoom) { fail(ws, 'IN_ROOM', 'Đang ở phòng cờ'); return; }
    const game = String(m.game || 'xiangqi');
    if (!['xiangqi', 'chess', 'othello'].includes(game)) { fail(ws, 'BAD_GAME', 'Môn cờ không hợp lệ'); return; }
    const code = boardCode();
    const br = { code, game, st: BOARD.createGame(game), players: [ws, null], tokens: [crypto.randomBytes(6).toString('hex'), null], lastActive: Date.now() };
    boardRooms.set(code, br);
    ws.boardRoom = br; ws.boardSeat = 0; ws.boardToken = br.tokens[0];
    boardSend(ws, { code, kind: 'joined', seat: 0, token: ws.boardToken, room: boardPublic(br), state: br.st });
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
    boardSend(ws, { code, kind: 'joined', seat: 1, token: ws.boardToken, room: boardPublic(br), state: br.st });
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
    boardSend(ws, { code, kind: 'joined', seat, token: ws.boardToken, room: boardPublic(br), state: br.st, resume: true });
    return;
  }
  if (m.t === 'bLeave') { boardLeave(ws); return; }
  const br = ws.boardRoom;
  if (!br) { fail(ws, 'NO_ROOM', 'Chưa vào phòng cờ'); return; }
  br.lastActive = Date.now();
  if (m.t === 'bMove') {
    if (br.st.status !== 'playing') { fail(ws, 'DONE', 'Ván đã kết thúc'); return; }
    if (br.count < 2) { fail(ws, 'WAIT', 'Chờ đối thủ vào phòng'); return; }
    // Xác định phe theo môn: seat0 = Đỏ/Trắng/Đen(cờ lật), seat1 = còn lại
    const firstSide = br.game === 'xiangqi' ? 'r' : br.game === 'chess' ? 'w' : 'b';
    const side = ws.boardSeat === 0 ? firstSide : (firstSide === 'b' ? 'w' : 'b');
    if (br.st.turn !== side) { fail(ws, 'TURN', 'Chưa đến lượt bạn'); return; }
    const mv = m.mv;
    if (!mv || !Number.isInteger(mv.x) || !Number.isInteger(mv.y) || !Number.isInteger(mv.x2) || !Number.isInteger(mv.y2)) {
      fail(ws, 'BAD_MOVE', 'Nước đi không hợp lệ'); return;
    }
    if (mv.x < 0 || mv.y < 0 || mv.x2 < 0 || mv.y2 < 0 || mv.x >= br.st.w || mv.y >= br.st.h || mv.x2 >= br.st.w || mv.y2 >= br.st.h) {
      fail(ws, 'BAD_MOVE', 'Nước đi ngoài bàn'); return;
    }
    const info = BOARD.applyMove(br.st, { x: mv.x, y: mv.y, x2: mv.x2, y2: mv.y2, promoTo: 'q' });
    if (!info) { fail(ws, 'ILLEGAL', 'Nước đi không đúng luật'); return; }
    boardBroadcast(br, { code: br.code, kind: 'move', state: br.st, info, room: boardPublic(br) });
    return;
  }
  if (m.t === 'bNew') {
    if (br.count < 2) { fail(ws, 'WAIT', 'Chờ đối thủ'); return; }
    br.st = BOARD.createGame(br.game);
    boardBroadcast(br, { code: br.code, kind: 'new', state: br.st, room: boardPublic(br) });
    return;
  }
}

function handle(ws, m) {
  const now = Date.now();
  if (now - ws.rateT > 1000) { ws.rate = 0; ws.rateT = now; }
  if (++ws.rate > 300) { fail(ws, 'RATE', 'Gửi quá nhanh'); return; }
  ws.lastSeen = now;

  if (m.t === 'ping') { send(ws, { t: 'pong', ts: m.ts || 0 }); return; }
  if (typeof m.t === 'string' && m.t.startsWith('b')) { handleBoard(ws, m); return; }
  if (m.t === 'create') {
    if (ws.room) { fail(ws, 'IN_ROOM', 'Đang ở trong phòng'); return; }
    const { r, token } = makeRoom(ws, m.name);
    send(ws, { t: 'joined', code: r.code, seat: 0, token, room: roomPublic(r) });
    return;
  }
  if (m.t === 'join') { if (ws.room) { fail(ws, 'IN_ROOM', 'Đang ở trong phòng'); return; } joinRoom(ws, m); return; }
  if (m.t === 'reconnect') {
    const code = String(m.code || '').toUpperCase().trim();
    const r = rooms.get(code);
    if (!r) { fail(ws, 'NO_ROOM', 'Không tìm thấy phòng'); return; }
    const seat = r.players.findIndex(p => p && p.token === m.token);
    if (seat < 0) { fail(ws, 'BAD_TOKEN', 'Phiên không hợp lệ'); return; }
    const p = r.players[seat];
    if (p.ws && p.ws !== ws && p.ws.readyState === 1) { fail(ws, 'TAKEN', 'Slot đang có kết nối'); return; }
    p.ws = ws; p.disconnectedAt = 0;
    ws.room = r; ws.seat = seat; ws.token = p.token;
    r.lastActive = Date.now();
    send(ws, { t: 'joined', code, seat, token: p.token, room: roomPublic(r), resume: true });
    broadcast(r, { t: 'room', room: roomPublic(r), note: 'Đã kết nối lại' });
    return;
  }

  const r = ws.room;
  if (!r) { fail(ws, 'NO_ROOM', 'Chưa vào phòng'); return; }
  const p = r.players[ws.seat];
  if (!p) { fail(ws, 'NO_SLOT', 'Slot không còn'); return; }
  r.lastActive = now;

  if (m.t === 'pick') {
    if (r.phase === 'fight' || r.phase === 'countdown') { fail(ws, 'PHASE', 'Trận đã bắt đầu'); return; }
    const ch = String(m.char || '');
    if (charIds.indexOf(ch) < 0) { fail(ws, 'BAD_CHAR', 'Nhân vật không hợp lệ'); return; }
    const wp = String(m.weapon || 'none');
    if (weaponIds.indexOf(wp) < 0) { fail(ws, 'BAD_WEAPON', 'Vũ khí không hợp lệ'); return; }
    p.char = ch; p.weapon = wp; p.ready = false; p.rematch = false;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    return;
  }
  if (m.t === 'weapon') {
    if (r.phase === 'fight' || r.phase === 'countdown') { fail(ws, 'PHASE', 'Trận đã bắt đầu'); return; }
    const wp = String(m.weapon || 'none');
    if (weaponIds.indexOf(wp) < 0) { fail(ws, 'BAD_WEAPON', 'Vũ khí không hợp lệ'); return; }
    p.weapon = wp; p.ready = false;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    return;
  }
  if (m.t === 'map') {
    if (ws.seat !== r.host) { fail(ws, 'HOST', 'Chỉ chủ phòng đổi sân'); return; }
    if (r.phase === 'fight' || r.phase === 'countdown') { fail(ws, 'PHASE', 'Trận đã bắt đầu'); return; }
    const map = String(m.map || '');
    if (mapIds.indexOf(map) < 0) { fail(ws, 'BAD_MAP', 'Sân không hợp lệ'); return; }
    r.map = map;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    return;
  }
  if (m.t === 'ready') {
    if (!p.char) { fail(ws, 'NO_CHAR', 'Chưa chọn nhân vật'); return; }
    p.ready = !!m.value;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    maybeStart(r);
    return;
  }
  if (m.t === 'rematch') {
    if (r.phase !== 'result') { fail(ws, 'PHASE', 'Chưa kết thúc trận'); return; }
    p.rematch = !!m.value;
    broadcast(r, { t: 'room', room: roomPublic(r) });
    if (r.players[0] && r.players[1] && r.players[0].rematch && r.players[1].rematch) beginMatch(r);
    return;
  }
  if (m.t === 'leave') { leaveRoom(ws, true); return; }
  if (m.t === 'input') {
    if (r.phase !== 'fight') return;
    const seq = Number(m.seq) | 0;
    if (seq <= p.lastSeq) return;
    p.lastSeq = seq;
    p.inp.mx = clamp(num(m.mx), -1, 1);
    p.inp.my = clamp(num(m.my), -1, 1);
    p.inp.block = !!m.block;
    // action edge: xếp hàng, tick sau tiêu thụ 1 lần
    const acts = ['attack', 's1', 's2', 's3', 'ult', 'combo', 'jump', 'dash'];
    for (const a of acts) if (m[a] && p.buffer.length < 6) p.buffer.push({ a, ttl: 0.6 });
    return;
  }
}

function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function onDisconnect(ws) {
  if (ws && ws.boardRoom) boardLeave(ws);
  const r = ws.room;
  if (!r) return;
  const p = r.players[ws.seat];
  if (!p) return;
  p.ws = null; p.disconnectedAt = Date.now();
  broadcast(r, { t: 'room', room: roomPublic(r), note: p.name + ' mất kết nối' });
}

function leaveRoom(ws, voluntary) {
  const r = ws.room;
  if (!r) return;
  const seat = ws.seat;
  const p = r.players[seat];
  if (p && p.ws === ws) p.ws = null;
  if (r.phase === 'fight' || r.phase === 'countdown') {
    r.phase = 'result';
    r.winner = otherSeat(seat);
    broadcast(r, { t: 'result', winner: r.winner, forfeit: true, room: roomPublic(r), stats: statsOf(r) });
  }
  if (voluntary) {
    r.players[seat] = null;             // thu hồi slot + token
  } else if (p) {
    p.disconnectedAt = Date.now();      // giữ slot cho reconnect
  }
  const remain = r.players.filter(Boolean);
  if (remain.length === 0) { rooms.delete(r.code); }
  else {
    if (r.host === seat) {
      r.host = r.players.findIndex(x => x);
      if (r.host < 0) r.host = 0;
    }
    if (r.phase === 'fight' || r.phase === 'countdown') r.phase = 'result';
    broadcast(r, { t: 'room', room: roomPublic(r), note: voluntary ? p.name + ' đã rời phòng' : 'Đối thủ mất kết nối' });
  }
  ws.room = null; ws.seat = -1;
  send(ws, { t: 'left_ok' });
}

function maybeStart(r) {
  if (r.phase !== 'lobby') return;
  const a = r.players[0], b = r.players[1];
  if (a && b && a.char && b.char && a.ready && b.ready) beginMatch(r);
}

function beginMatch(r) {
  r.phase = 'countdown';
  r.countdown = 3;
  r.winner = -1; r.tick = 0; r.projs = []; r.fields = [];
  r.evId = 0; r.events = [];
  for (let i = 0; i < 2; i++) {
    const p = r.players[i];
    if (!p) continue;
    p.ready = false; p.rematch = false; p.buffer = []; p.lastSeq = 0; p.dmgDealt = 0;
    p.inp = { mx: 0, my: 0, block: false };
    try {
      const f = new HA.Fighter(p.char, i, false);
      HA.applyWeapon(f, p.weapon || 'none');
      f.reset(i === 0 ? -180 : 180, i === 0 ? 1 : -1);
      f._opp = null;
      p.f = f;
      p.maxHp = f.maxHp;
    } catch (e) {
      console.error('[beginMatch]', e.message);
    }
  }
  if (r.players[0] && r.players[0].f && r.players[1] && r.players[1].f) {
    r.players[0].f._opp = r.players[1].f;
    r.players[1].f._opp = r.players[0].f;
  }
  broadcast(r, {
    t: 'start', room: roomPublic(r),
    loadout: r.players.map(p => p && p.f ? {
      id: p.char, weapon: p.weapon, name: CHARS[p.char].name,
      color: CHARS[p.char].color, hp: p.f.maxHp
    } : null)
  });
}

function hitbox(f, m) {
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
    const p = m.proj;
    const n = p.count || 1;
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * (p.spread || 0.12);
      room.projs.push({
        x: f.x + f.facing * 46, y: f.y + (p.yOff || -66) + (p.ground ? 20 : 0),
        vx: f.facing * p.speed * Math.cos(spread), vy: p.ground ? 0 : Math.sin(spread) * p.speed * 0.5,
        r: p.r || 14, life: p.life || 1.2, dmg: p.dmg || 40, kind: p.kind || 'bolt',
        color: p.color || f.char.color, owner: f, mv: m, pierce: !!p.pierce,
        hits: new Set(), delay: (p.interval ? i * p.interval / 60 : 0), ground: !!p.ground
      });
    }
  }
  if (m.aoe) {
    const a = m.aoe;
    room.fields.push({
      x: f.x + f.facing * (a.atX || 0), y: f.y + (a.atY || 0),
      r: a.r || 100, life: a.life || 0.5, max: a.life || 0.5,
      kind: a.kind || 'nova', owner: f, mv: m, t: 0,
      delay: a.delay || 0, tick: a.tick || 0, tickT: 0,
      dmg: a.dmg || m.dmg, done: false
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
    attackerId: attacker ? attacker.id : '',
    targetId: target ? target.id : '',
    element: attacker ? attacker.char.element : '',
    weapon: attacker ? attacker.weaponId || 'none' : 'none',
    x: Math.round(contact ? contact.x : 0),
    y: Math.round(contact ? contact.y : 0),
    facing: attacker ? attacker.facing : 1,
    severity: sev,
    dmg: Math.round(dmg),
    seed: (room.evId * 2654435761 + room.tick) >>> 0,
    confirmed: true
  });
  if (room.events.length > 64) room.events.splice(0, room.events.length - 64);
}

function resolveHits(room) {
  for (const f of room.players.map(p => p && p.f)) {
    if (!f || f.dead || !f.move) continue;
    const m = f.move;
    if (m.type === 'shot' || m.type === 'aoe' || m.type === 'field' || m.type === 'buff') continue;
    if (f.moveFrame < m.startup || f.moveFrame > m.startup + m.active) continue;
    const hb = hitbox(f, m);
    for (const t of room.players.map(p => p && p.f)) {
      if (!t || t === f || t.dead) continue;
      if (!aabb(hb, t.hurtbox())) continue;
      let idx = 0;
      if (m.hits > 1) idx = Math.floor((f.moveFrame - m.startup) / Math.max(2, m.interval || 8));
      if (idx >= (m.hits || 1)) continue;
      const key = t.id + ':' + idx;
      if (f.hitTargets.has(key)) continue;
      f.hitTargets.add(key);
      const contact = { x: hb.x + hb.w * 0.5, y: hb.y + hb.h * 0.45 };
      const res = t.takeHit(m, f, contact);
      pushEvent(room, res.type, f, t, m, contact, res);
      if (res.type === 'hit') { f.hitConfirmed = true; }
    }
  }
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
    for (const t of room.players.map(x => x && x.f)) {
      if (!t || t === p.owner || p.hits.has(t.id)) continue;
      const h = t.hurtbox();
      if (p.x > h.x - p.r && p.x < h.x + h.w + p.r && p.y > h.y - p.r && p.y < h.y + h.h + p.r) {
        p.hits.add(t.id);
        const mv = Object.assign({}, p.mv, { dmg: p.dmg });
        const contact = { x: p.x, y: p.y };
        const res = t.takeHit(mv, p.owner, contact);
        pushEvent(room, res.type, p.owner, t, mv, contact, res);
        if (!p.pierce) { removed = true; break; }
      }
    }
    if (removed || Math.abs(p.x) > 1100) room.projs.splice(i, 1);
  }
}

function updateFields(room, dt) {
  for (let i = room.fields.length - 1; i >= 0; i--) {
    const f = room.fields[i];
    f.t += dt; f.life -= dt;
    if (f.life <= 0) { room.fields.splice(i, 1); continue; }
    if (f.t < f.delay) continue;
    const hit = () => {
      for (const t of room.players.map(x => x && x.f)) {
        if (!t || t === f.owner || t.dead) continue;
        if (Math.hypot(t.x - f.x, (t.y - 55) - (f.y - 40)) < f.r + 26) {
          const mv = Object.assign({}, f.mv, { dmg: f.dmg });
          const contact = { x: t.x, y: t.y - 60 };
          const res = t.takeHit(mv, f.owner, contact);
          pushEvent(room, res.type, f.owner, t, mv, contact, res);
        }
      }
    };
    if (f.tick > 0) { f.tickT -= dt; if (f.tickT <= 0) { f.tickT = f.tick; hit(); } }
    else if (!f.done) { f.done = true; hit(); }
  }
}

function statsOf(r) {
  return r.players.map(p => p && p.f ? {
    dmg: Math.round(p.dmgDealt || 0), hp: Math.max(0, Math.round(p.f.hp)), maxHp: p.f.maxHp,
    combo: p.f.maxCombo || 0, weapon: p.weapon
  } : null);
}

function snapshot(r) {
  return {
    t: 'snap', code: r.code, phase: r.phase, tick: r.tick,
    ev: r.events.splice(0),
    time: Math.max(0, 99 - r.tick / 60), host: r.host,
    p: r.players.map(p => {
      if (!p || !p.f) return null;
      const f = p.f;
      return {
        x: Math.round(f.x), y: Math.round(f.y), facing: f.facing,
        hp: Math.max(0, Math.round(f.hp)), maxHp: f.maxHp,
        energy: Math.round(f.energy), state: f.state,
        blocking: !!f.blocking, hitstun: +f.hitstun.toFixed(2),
        combo: f.combo, dmg: Math.round(p.dmgDealt),
        move: f.move ? {
          name: f.move.name, pose: f.move.pose, type: f.move.type,
          startup: f.move.startup, active: f.move.active, recovery: f.move.recovery
        } : null,
        frame: f.move ? +f.moveFrame.toFixed(1) : 0,
        cds: { S1: +f.cds.S1.toFixed(2), S2: +f.cds.S2.toFixed(2), S3: +f.cds.S3.toFixed(2), ULT: +f.cds.ULT.toFixed(2), COMBO: +f.cds.COMBO.toFixed(2) },
        weapon: p.weapon, char: p.char, buf: p.buffer.length,
        buffs: { shield: f.buffs.shield > 0, atk: f.buffs.atk > 0, time: +f.buffs.time.toFixed(1) }
      };
    })
  };
}

// ---------- vòng lặp 60Hz ----------
let lastLoop = Date.now();
setInterval(() => {
  const now = Date.now();
  let dt = (now - lastLoop) / 1000;
  lastLoop = now;
  if (dt > 0.1) dt = 0.1;

  for (const [code, r] of rooms) {
    if (now - r.lastActive > ROOM_TTL) { rooms.delete(code); continue; }
    // reconnect grace
    for (let i = 0; i < 2; i++) {
      const p = r.players[i];
      if (p && !p.ws && p.disconnectedAt && now - p.disconnectedAt > RECONNECT_GRACE) {
        if (r.phase === 'fight') {
          r.phase = 'result'; r.winner = otherSeat(i);
          broadcast(r, { t: 'result', winner: r.winner, forfeit: true, reason: 'timeout', room: roomPublic(r), stats: statsOf(r) });
        }
        r.players[i] = null;
      }
    }
    if (r.phase === 'countdown') {
      r.countdown -= dt;
      if (r.countdown <= 0) { r.countdown = 0; r.phase = 'fight'; r.tick = 0; broadcast(r, { t: 'fight' }); }
      continue;
    }
    if (r.phase !== 'fight') continue;

    const a = r.players[0], b = r.players[1];
    if (!a || !b || !a.f || !b.f) continue;

    for (let i = 0; i < 2; i++) {
      const p = r.players[i], f = p.f;
      // input buffer: giữ action tới khi nhân vật có thể ra đòn
      for (let k = p.buffer.length - 1; k >= 0; k--) { p.buffer[k].ttl -= dt; if (p.buffer[k].ttl <= 0) p.buffer.splice(k, 1); }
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
      f._opp = r.players[otherSeat(i)].f;
      f.update(dt, { width: 1800, platforms: HA.MAPS[r.map] && HA.MAPS[r.map].platforms ? HA.MAPS[r.map].platforms : [] });
      if (f.move && f._actFor !== f.move && f.moveFrame >= f.move.startup) { f._actFor = f.move; activate(f, f.move, r); }
      p.dmgDealt = f.dmgDealt;
    }
    // tách thân: không cho hai đấu sĩ đứng chồng lên nhau
    if (a.f && b.f && !a.f.dead && !b.f.dead) {
      const dx = b.f.x - a.f.x, min = 46;
      if (Math.abs(dx) < min) {
        const push = (min - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
        a.f.x -= push; b.f.x += push;
      }
    }
    resolveHits(r);
    updateProjs(r, dt);
    updateFields(r, dt);
    r.tick++;
    if (r.tick % 2 === 0) broadcast(r, snapshot(r));
    if (a.f.dead || b.f.dead || r.tick >= 99 * 60) {
      r.phase = 'result';
      r.winner = a.f.hp === b.f.hp ? -1 : (a.f.hp > b.f.hp ? 0 : 1);
      pushEvent(r, 'ko', r.players[r.winner < 0 ? 0 : r.winner].f, null, null,
        { x: r.winner < 0 ? 0 : r.players[r.winner].f.x, y: -80 }, { dmg: 0 });
      broadcast(r, { t: 'result', winner: r.winner, room: roomPublic(r), stats: statsOf(r), snapshot: snapshot(r) });
    }
  }
}, TICK);

setInterval(() => {
  const now = Date.now();
  for (const ws of sockets.slice()) if (now - ws.lastSeen > HEARTBEAT_MS * 2) closeWs(ws);
  for (const ws of sockets) if (now - ws.lastSeen > HEARTBEAT_MS) send(ws, { t: 'ping' });
}, HEARTBEAT_MS / 2);

server.listen(PORT, () => console.log(`Hustle Arena online on :${PORT}  /health  chars=${charIds.length} weapons=${weaponIds.length}`));
