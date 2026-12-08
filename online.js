/* Hustle Arena — online.js
 * Client phòng online nhiều người: 1v1 → 5v5 (tối đa 10 người thật).
 * Server authoritative: client chỉ gửi input, nhận snapshot và nội suy.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const cfg = HA.ONLINE_CONFIG || { url: '', saved: {} };
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // ---------- trạng thái ----------
  let ws = null, connState = 'idle', myId = '', code = '', token = '', room = null, me = null;
  let phase = 'lobby', snap = null, lastSnapAt = 0, resultData = null;
  let fighters = new Map();       // pid -> Fighter
  let order = [];                 // pid theo thứ tự loadout
  let targets = new Map();        // pid -> {x,y}
  let actions = [], keys = {}, stick = { x: 0, y: 0 };
  let raf = 0, lastTs = 0, seq = 0, lastInputAt = 0, sentActions = 0, eventsSeen = 0;
  let rtt = 0, pingT = 0, reconnectT = 0, graceLeft = 0, retryDelay = 800;
  let roomList = [], pendingCreate = false, msgCount = 0, lastType = '', reconnects = 0;
  let hudBuilt = false;
  const seen = new Set();

  // ---------- panel ----------
  function panel() {
    let p = $('#online-panel');
    if (!p) {
      p = document.createElement('div');
      p.className = 'modal online-panel';
      p.id = 'online-panel';
      p.innerHTML = `<div class="modal-card wide online-card">
        <div class="modal-head">
          <h2>ĐẤU ONLINE <span class="oh-badge">1v1 → 5v5</span></h2>
          <button class="modal-x" data-on="closepanel" aria-label="Đóng">✕</button>
        </div>
        <p class="online-status" id="online-status"></p>
        <div id="online-body"></div>
      </div>`;
      document.body.appendChild(p);
      p.addEventListener('click', e => {
        if (e.target === p) { closePanel(); return; }   // click nền = đóng panel, KHÔNG rời phòng
        const b = e.target.closest('[data-on]');
        if (b) { e.preventDefault(); action(b.dataset.on, b); return; }
        const s = e.target.closest('[data-slot]');
        if (s) { send({ t: 'slot', team: s.dataset.team, slot: +s.dataset.slot }); return; }
        const k = e.target.closest('[data-kick]');
        if (k) {
          const name = k.dataset.name || 'người này';
          if (confirm('Mời ' + name + ' ra khỏi phòng?')) send({ t: 'kick', id: k.dataset.kick });
          return;
        }
        const h = e.target.closest('[data-host]');
        if (h) { send({ t: 'host', id: h.dataset.host }); return; }
        const lk = e.target.closest('[data-lockslot]');
        if (lk) send({ t: 'lockslot', id: lk.dataset.lockslot, value: lk.dataset.lockval === '1' });
      });
    }
    return p;
  }
  function openPanel() {
    panel().classList.add('show');
    document.body.classList.add('modal-open');
    if (!cfg.enabled) { setStatus('Online đang tắt (?offline=1)', 'bad'); renderConfig(); return; }
    if (!cfg.url) { setStatus(cfg.statusText(), 'warn'); renderConfig(); return; }
    if (connState !== 'open' && connState !== 'connecting') connect();
    if (room) renderRoom(); else renderLobby();
    if (connState === 'open') send({ t: 'rooms' });
  }
  function closePanel() {
    const p = $('#online-panel');
    if (p) p.classList.remove('show');
    document.body.classList.remove('modal-open');
  }
  function setStatus(s, kind) {
    const e = $('#online-status');
    if (!e) return;
    e.textContent = s;
    e.className = 'online-status' + (kind ? ' st-' + kind : '');
  }
  function myName() {
    try {
      let n = localStorage.getItem('ha_name');
      if (!n) { n = 'P' + (10 + Math.floor(Math.random() * 89)); localStorage.setItem('ha_name', n); }
      return n;
    } catch (e) { return 'P' + (10 + Math.floor(Math.random() * 89)); }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  HA.Online = {
    open: openPanel,
    close: closePanel,
    get connected() { return connState === 'open'; },
    get inRoom() { return !!room; },
    get phase() { return phase; },
    press(a) { if (phase === 'fight' && actions.length < 12) actions.push(a); },
    setStick(x, y) { stick.x = x || 0; stick.y = y || 0; },
    debug() { return { phase, myId, code, connState, sentActions, eventsSeen, rtt, fighters: fighters.size, room, msgCount, lastType, snap, reconnects }; },
    _drop() { try { if (ws) ws.close(); } catch (e) {} },
    quitMatch() {
      if (room && phase !== 'lobby') {
        if (!confirm('Rời trận online và trở về menu?')) return false;
      }
      send({ t: 'leave' });
      resetAll();
      document.body.classList.remove('online-match');
      closePanel();
      return true;
    }
  };

  // ---------- kết nối ----------
  function connect() {
    if (!cfg.url) { renderConfig(); return; }
    if (ws && ws.readyState <= 1) return;
    connState = 'connecting';
    setStatus('Đang kết nối ' + cfg.url + ' …', 'warn');
    try { ws = new WebSocket(cfg.url); } catch (e) { setStatus('Không tạo được WebSocket: ' + e.message, 'bad'); return; }
    ws.onopen = () => {
      connState = 'open';
      retryDelay = 800;
      setStatus('Đã kết nối · ' + cfg.url, 'ok');
      fetch(cfg.url.replace(/^ws/, 'http').replace(/\/ws$/, '') + '/health')
        .then(r => r.json()).then(j => {
          if (j && j.ok) setStatus('Server OK · ' + j.chars + ' đấu sĩ · ' + j.weapons + ' vũ khí · ' + (j.rooms || 0) + ' phòng', 'ok');
        }).catch(() => {});
      if (cfg.saved && cfg.saved.code && cfg.saved.token) {
        send({ t: 'reconnect', code: cfg.saved.code, token: cfg.saved.token });
      } else if (room) {
        renderRoom();
      } else {
        renderLobby();
        send({ t: 'rooms' });
      }
      if (pingT) clearInterval(pingT);
      pingT = setInterval(() => {
        if (connState !== 'open') return;
        send({ t: 'ping', ts: performance.now() });
        if (rtt) send({ t: 'lat', ms: rtt });
      }, 3000);
      send({ t: 'ping', ts: performance.now() });
      if (room) send({ t: 'sync' });
    };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } handle(m); };
    ws.onclose = () => {
      connState = 'closed';
      if (pingT) { clearInterval(pingT); pingT = 0; }
      if (phase === 'fight' || phase === 'countdown') {
        graceLeft = 30;
        setStatus('Mất kết nối · đang thử nối lại (còn ' + graceLeft + 's)', 'bad');
      } else if (room) {
        setStatus('Mất kết nối server · đang thử lại…', 'bad');
      }
      scheduleReconnect();
    };
    ws.onerror = () => {
      connState = 'closed';
      setStatus('Không kết nối được ' + cfg.url + '. Kiểm tra server / WSS.', 'bad');
    };
  }
  function scheduleReconnect() {
    if (reconnectT) return;
    if (!cfg.url) return;
    reconnectT = setTimeout(() => {
      reconnectT = 0;
      if (connState === 'open' || connState === 'connecting') return;
      if (phase === 'fight') {
        graceLeft -= 2;
        if (graceLeft <= 0) { resetAll(); document.body.classList.remove('online-match'); renderLobby(); return; }
        setStatus('Đang nối lại… còn ' + graceLeft + 's', 'warn');
      }
      connect();
      retryDelay = Math.min(8000, retryDelay * 1.6);
      scheduleReconnect();
    }, retryDelay);
  }
  function send(o) {
    if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; }
    if (o && o.t === 'create' || o && o.t === 'join') setStatus('Chưa kết nối server', 'bad');
    return false;
  }

  function handle(m) {
    msgCount++; lastType = m.t;
    if (m.t === 'server') {
      setStatus(m.msg || 'Máy chủ đang bảo trì', 'bad');
      actions = [];
      return;
    }
    if (m.t === 'error') { setStatus(m.msg || m.code, 'bad'); pendingCreate = false; renderButtons(); return; }
    if (m.t === 'ping') { send({ t: 'pong', ts: m.ts || 0 }); return; }
    if (m.t === 'pong') {
      if (m.ts) {
        rtt = Math.max(1, Math.round(performance.now() - m.ts));
        updateLag();
      }
      return;
    }
    if (m.t === 'roomlist') { roomList = m.rooms || []; if (!room) renderLobby(); return; }
    if (m.t === 'hello') { myId = m.id; return; }
    if (m.t === 'joined') {
      code = m.code; token = m.token; room = m.room; me = m.me; myId = m.me.id;
      if (m.resume) reconnects++;
      cfg.saved = { code, token };
      try { localStorage.setItem('ha_online', JSON.stringify(cfg.saved)); } catch (e) {}
      pendingCreate = false;
      phase = room.phase === 'fight' || room.phase === 'countdown' ? 'fight' : room.phase === 'result' ? 'result' : 'lobby';
      if (room.phase === 'fight' || room.phase === 'countdown') {
        setStatus('Đang vào trận…', 'ok');
        send({ t: 'sync' });
      } else if (room.phase === 'result') {
        renderResult(null);
      } else {
        renderRoom();
      }
      return;
    }
    if (m.t === 'kicked') {
      resetAll(); document.body.classList.remove('online-match');
      if (HA.App) HA.App.show('scr-home');
      leaveFightView(); setStatus(m.msg || 'Bạn đã bị mời ra', 'bad'); renderLobby();
      return;
    }
    if (m.t === 'left_ok') {
      resetAll(); document.body.classList.remove('online-match');
      if (HA.App) HA.App.show('scr-home');
      leaveFightView(); renderLobby(); return;
    }
    if (m.t === 'room') {
      room = m.room;
      const mine = findMe(room);
      if (mine) me = mine;
      if (room && room.phase === 'lobby' && phase !== 'fight') {
        if (phase !== 'lobby') { phase = 'lobby'; leaveFightView(); }
        renderRoom();
      }
      if (m.note) setStatus(m.note, 'warn');
      return;
    }
    if (m.t === 'start') {
      phase = 'fight'; resultData = null; me = null;
      startFight(m.loadout || [], m.room);
      return;
    }
    if (m.t === 'fight') { announce('FIGHT!'); return; }
    if (m.t === 'roundstart') { announce('ROUND ' + m.round); if (m.room) room = m.room; return; }
    if (m.t === 'respawn') { return; }
    if (m.t === 'snap') { onSnap(m); return; }
    if (m.t === 'round') {
      if (m.room) room = m.room;
      announce(m.winner ? (m.winner === myTeam() ? 'HIỆP NÀY: THẮNG' : 'HIỆP NÀY: THUA') : 'HÒA HIỆP');
      if (m.snapshot) onSnap(m.snapshot, true);
      if (m.matchOver) { phase = 'result'; }
      return;
    }
    if (m.t === 'result') {
      phase = 'result'; resultData = m;
      if (m.room) room = m.room;
      setTimeout(() => renderResult(m), 900);
      return;
    }
  }

  function findMe(r) {
    if (!r || !r.teams) return null;
    for (const t of ['A', 'B']) {
      for (const p of r.teams[t]) if (p && p.id === myId) return p;
    }
    return null;
  }
  function myTeam() { return me ? me.team : null; }
  function myPid() { return me ? me.id : ''; }

  function resetAll() {
    room = null; me = null; code = ''; token = ''; phase = 'lobby'; snap = null; resultData = null;
    fighters.clear(); order = []; targets.clear(); actions = []; keys = {}; stick = { x: 0, y: 0 };
    cfg.saved = { code: '', token: '' };
    try { localStorage.removeItem('ha_online'); } catch (e) {}
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (reconnectT) { clearTimeout(reconnectT); reconnectT = 0; }
    if (pingT) { clearInterval(pingT); pingT = 0; }
    document.body.classList.remove('modal-open');
    seen.clear();
  }

  // ---------- UI: lobby ----------
  function renderButtons() {
    const c = $('#btn-create'), j = $('#btn-join');
    if (c) { c.disabled = pendingCreate; c.textContent = pendingCreate ? 'ĐANG TẠO…' : 'TẠO PHÒNG MỚI'; }
    if (j) j.disabled = false;
  }
  function renderConfig() {
    const b = $('#online-body');
    if (!b) return;
    b.innerHTML = `
      <div class="online-box">
        <h3>ĐỊA CHỈ WEBSOCKET</h3>
        <input id="ws-url" class="online-input" placeholder="wss://ten-mien-cua-ban/ws" value="${esc(cfg.url || '')}">
        <div class="online-actions left">
          <button class="btn btn-primary" data-on="saveurl">LƯU & KẾT NỐI</button>
          <button class="btn" data-on="retry">THỬ LẠI</button>
        </div>
        <p class="note">Local: <code>ws://localhost:8787</code> · Internet: <code>wss://domain/ws</code>. Trang HTTPS không dùng được <code>ws://</code> trừ localhost.</p>
      </div>`;
  }
  function renderLobby() {
    phase = 'lobby';
    const b = $('#online-body');
    if (!b) return;
    b.innerHTML = `
      <div class="online-grid">
        <div class="online-box">
          <h3>TẠO PHÒNG</h3>
          <div class="online-row">
            <label class="mini">Đội A</label>
            <select id="size-a" class="online-input">${[1, 2, 3, 4, 5].map(n => `<option value="${n}">${n}</option>`).join('')}</select>
            <label class="mini">Đội B</label>
            <select id="size-b" class="online-input">${[1, 2, 3, 4, 5].map(n => `<option value="${n}">${n}</option>`).join('')}</select>
          </div>
          <button class="btn btn-primary wide" id="btn-create" data-on="create">TẠO PHÒNG MỚI</button>
          <p class="note">Bạn là chủ phòng. Chọn 1v1, 2v2 … 5v5 hoặc lệch đội.</p>
        </div>
        <div class="online-box">
          <h3>THAM GIA</h3>
          <input id="join-code" class="online-input" maxlength="5" placeholder="MÃ PHÒNG" autocomplete="off">
          <button class="btn wide" id="btn-join" data-on="join">VÀO PHÒNG</button>
          <p class="note">Nhập mã 5 ký tự bạn nhận được.</p>
        </div>
      </div>
      <div class="online-box">
        <div class="online-head-row">
          <h3>PHÒNG CÔNG KHAI</h3>
          <button class="btn tiny" data-on="refresh">LÀM MỚI</button>
        </div>
        <div class="room-list">${roomList.length ? roomList.map(r => `
          <button class="room-item" data-on="quickjoin" data-code="${esc(r.code)}">
            <b>${esc(r.code)}</b><span>${esc(r.mode)} · ${r.count}/${r.capacity}</span><em>${esc(mapName(r.map))}</em>
          </button>`).join('') : '<p class="note">Chưa có phòng nào. Hãy tạo phòng đầu tiên.</p>'}
        </div>
      </div>
      <div class="online-actions left">
        <button class="btn" data-on="cfg">ĐỔI SERVER</button>
        <button class="btn" data-on="howto">HƯỚNG DẪN ONLINE</button>
      </div>`;
    renderButtons();
  }
  function mapName(id) { return HA.MAPS && HA.MAPS[id] ? HA.MAPS[id].name : id; }
  function weaponOptions(sel) {
    return Object.values(HA.WEAPONS).map(w => `<option value="${esc(w.id)}" ${sel === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('');
  }
  function charOptions(sel) {
    return HA.ROSTER.map(id => `<option value="${id}" ${sel === id ? 'selected' : ''}>${esc(HA.CHARS[id].name)} · ${esc(HA.CHARS[id].title)}</option>`).join('');
  }

  function slotHtml(p, team, i, isMe, isHost) {
    if (!p) return `<button class="tslot empty" data-slot="${i}" data-team="${team}"><span>+</span><em>TRỐNG</em></button>`;
    const c = p.char && HA.CHARS[p.char] ? HA.CHARS[p.char] : null;
    const w = p.weapon && HA.WEAPONS[p.weapon] ? HA.WEAPONS[p.weapon] : null;
    return `<div class="tslot ${isMe ? 'me' : ''} ${p.ready ? 'ready' : ''}" data-team="${team}" data-id="${esc(p.id)}">
      <div class="tslot-top">
        <b>${esc(p.name)}${p.isCpu ? ' <i>CPU</i>' : ''}${p.id === (room && room.host) ? ' <i class="host-tag">HOST</i>' : ''}</b>
        <span class="dot ${p.connected ? 'on' : 'off'}" title="${p.connected ? 'Đang kết nối' : 'Mất kết nối'}"></span>
      </div>
      <div class="tslot-body">
        <span class="tslot-char" style="color:${c ? c.color : 'inherit'}">${c ? esc(c.name) : '— chưa chọn —'}</span>
        <small>${w ? esc(w.name) : ''} ${p.ping ? '· ' + p.ping + 'ms' : ''}</small>
      </div>
      <div class="tslot-foot">
        <i class="ready-pill">${p.ready ? 'SẴN SÀNG' : 'CHỜ'}</i>
        ${isHost ? `<button class="link-btn" data-lockslot="${esc(p.id)}" data-lockval="${p.locked ? '0' : '1'}">${p.locked ? '🔒 MỞ KHOÁ' : '🔓 KHOÁ SLOT'}</button>` : (p.locked ? '<i class="lock-tag">🔒</i>' : '')}
        ${isHost && !p.isCpu && !isMe ? `<button class="link-btn" data-kick="${esc(p.id)}" data-name="${esc(p.name)}">MỜI RA</button>` : ''}
        ${isHost && !p.isCpu && !isMe ? `<button class="link-btn" data-host="${esc(p.id)}">CHUYỂN HOST</button>` : ''}
      </div>
    </div>`;
  }

  function renderRoom() {
    if (!room) { renderLobby(); return; }
    if (room.phase === 'result') { renderResult(resultData); return; }
    const b = $('#online-body');
    if (!b) return;
    phase = 'lobby';
    const isHost = room.host === myId;
    const myChar = me && me.char ? HA.CHARS[me.char] : null;
    const info = myChar ? HA.weaponInfo(me.char, me.weapon || 'none') : null;
    const invite = location.origin + location.pathname + '?join=' + room.code;
    const r = room.rules;
    b.innerHTML = `
      <div class="room-head">
        <div class="online-code">MÃ PHÒNG <b>${esc(room.code)}</b>
          <button class="btn tiny" data-on="copy">SAO CHÉP</button>
          <button class="btn tiny" data-on="invite">LINK MỜI</button>
        </div>
        <div class="room-meta">${r.sizeA}v${r.sizeB} · ${room.count.A + room.count.B}/${room.capacity} người · ${esc(mapName(room.map))}${room.locked ? ' · 🔒 ĐÃ KHOÁ' : ''}</div>
      </div>
      <div class="teams">
        <div class="team-col a">
          <div class="team-head"><b>ĐỘI A</b><span>${room.count.A}/${r.sizeA}</span></div>
          ${Array.from({ length: r.sizeA }, (_, i) => slotHtml(room.teams.A[i], 'A', i, room.teams.A[i] && room.teams.A[i].id === myId, isHost)).join('')}
          ${me && me.team !== 'A' && !me.locked ? `<button class="btn tiny wide" data-on="teamA">CHUYỂN SANG ĐỘI A</button>` : ''}
        </div>
        <div class="team-col b">
          <div class="team-head"><b>ĐỘI B</b><span>${room.count.B}/${r.sizeB}</span></div>
          ${Array.from({ length: r.sizeB }, (_, i) => slotHtml(room.teams.B[i], 'B', i, room.teams.B[i] && room.teams.B[i].id === myId, isHost)).join('')}
          ${me && me.team !== 'B' && !me.locked ? `<button class="btn tiny wide" data-on="teamB">CHUYỂN SANG ĐỘI B</button>` : ''}
        </div>
      </div>
      <div class="online-grid">
        <div class="online-box">
          <h3>ĐẤU SĨ CỦA BẠN</h3>
          <select id="pick-char" class="online-input"><option value="">— Chọn đấu sĩ —</option>${charOptions(me && me.char)}</select>
          <select id="pick-weapon" class="online-input">${weaponOptions(me ? me.weapon : 'none')}</select>
          <p class="note">${info ? esc(info.label + ' · ' + info.note) : 'Chọn nhân vật và vũ khí trước khi sẵn sàng.'}</p>
          <button class="btn ${me && me.ready ? 'ready-on' : ''} wide" data-on="ready">${me && me.ready ? 'ĐÃ SẴN SÀNG' : 'SẴN SÀNG'}</button>
        </div>
        <div class="online-box">
          <h3>LUẬT TRẬN ${isHost ? '(BẠN ĐẶT)' : ''}</h3>
          <div class="rule-grid">
            <label>Đội A</label><select class="online-input" data-rule="sizeA" ${isHost ? '' : 'disabled'}>${[1, 2, 3, 4, 5].map(n => `<option ${n === r.sizeA ? 'selected' : ''}>${n}</option>`).join('')}</select>
            <label>Đội B</label><select class="online-input" data-rule="sizeB" ${isHost ? '' : 'disabled'}>${[1, 2, 3, 4, 5].map(n => `<option ${n === r.sizeB ? 'selected' : ''}>${n}</option>`).join('')}</select>
            <label>Thời gian</label><select class="online-input" data-rule="timeLimit" ${isHost ? '' : 'disabled'}>${[0, 60, 99, 120, 180].map(n => `<option value="${n}" ${n === r.timeLimit ? 'selected' : ''}>${n ? n + 's' : 'Không giới hạn'}</option>`).join('')}</select>
            <label>Best of</label><select class="online-input" data-rule="bestOf" ${isHost ? '' : 'disabled'}>${[1, 3, 5].map(n => `<option value="${n}" ${n === r.bestOf ? 'selected' : ''}>${n}</option>`).join('')}</select>
            <label>Mạng</label><select class="online-input" data-rule="lives" ${isHost ? '' : 'disabled'}>${[1, 2, 3].map(n => `<option value="${n}" ${n === r.lives ? 'selected' : ''}>${n} mạng</option>`).join('')}</select>
            <label>Đồng đội</label><select class="online-input" data-rule="friendlyFire" ${isHost ? '' : 'disabled'}>
              <option value="0" ${!r.friendlyFire ? 'selected' : ''}>Không đánh trúng</option>
              <option value="1" ${r.friendlyFire ? 'selected' : ''}>Bật friendly fire</option></select>
            <label>CPU lấp chỗ</label><select class="online-input" data-rule="fillCpu" ${isHost ? '' : 'disabled'}>
              <option value="0" ${!r.fillCpu ? 'selected' : ''}>Không</option>
              <option value="1" ${r.fillCpu ? 'selected' : ''}>Có</option></select>
          </div>
          <div class="online-row">
            <label class="mini">SÂN</label>
            <select id="pick-map" class="online-input" ${isHost ? '' : 'disabled'}>
              ${HA.MAPLIST.map(id => `<option value="${id}" ${room.map === id ? 'selected' : ''}>${esc(HA.MAPS[id].name)}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
      <div class="online-actions">
        ${isHost ? `<button class="btn ${room.locked ? 'on' : ''}" data-on="lock">${room.locked ? 'MỞ KHOÁ PHÒNG' : 'KHOÁ PHÒNG'}</button>` : ''}
        ${isHost ? `<button class="btn" data-on="addcpu">THÊM CPU</button>` : ''}
        ${isHost ? `<button class="btn btn-primary" data-on="start">BẮT ĐẦU</button>` : '<span class="note">Chờ chủ phòng bắt đầu…</span>'}
        <button class="btn danger" data-on="leave">RỜI PHÒNG</button>
      </div>
      <p class="note">Link mời: <code>${esc(invite)}</code></p>`;
    renderButtons();
  }

  function action(a, el) {
    if (a === 'closepanel') { closePanel(); return; }
    if (a === 'create') {
      if (pendingCreate) return;
      const sa = +($('#size-a') || {}).value || 1;
      const sb = +($('#size-b') || {}).value || 1;
      pendingCreate = true; renderButtons();
      const ok = send({ t: 'create', name: myName(), rules: { sizeA: sa, sizeB: sb } });
      if (!ok) { pendingCreate = false; renderButtons(); }
      return;
    }
    if (a === 'join') {
      const v = ($('#join-code') || {}).value || '';
      if (v.trim().length < 4) { setStatus('Nhập mã phòng 5 ký tự', 'bad'); return; }
      send({ t: 'join', code: v.trim().toUpperCase(), name: myName() });
      return;
    }
    if (a === 'quickjoin') { send({ t: 'join', code: (el.dataset.code || '').toUpperCase(), name: myName() }); return; }
    if (a === 'refresh') { send({ t: 'rooms' }); return; }
    if (a === 'copy') {
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => setStatus('Đã copy mã ' + code, 'ok')).catch(() => setStatus('Mã: ' + code, 'warn'));
      else setStatus('Mã: ' + code, 'warn');
      return;
    }
    if (a === 'invite') {
      const url = location.origin + location.pathname + '?join=' + code;
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => setStatus('Đã copy link mời', 'ok')).catch(() => setStatus(url, 'warn'));
      return;
    }
    if (a === 'ready') {
      const ch = ($('#pick-char') || {}).value, wp = ($('#pick-weapon') || {}).value || 'none';
      if (!ch && !(me && me.char)) { setStatus('Chọn nhân vật trước', 'bad'); return; }
      if (ch) send({ t: 'pick', char: ch, weapon: wp });
      send({ t: 'ready', value: !(me && me.ready) });
      return;
    }
    if (a === 'teamA') { send({ t: 'team', team: 'A' }); return; }
    if (a === 'teamB') { send({ t: 'team', team: 'B' }); return; }
    if (a === 'lock') { send({ t: 'lock', value: !(room && room.locked) }); return; }
    if (a === 'addcpu') {
      const team = me && me.team === 'A' ? 'B' : 'A';
      send({ t: 'cpu', team });
      return;
    }
    if (a === 'start') { send({ t: 'start' }); return; }
    if (a === 'leave') {
      if (room && room.phase !== 'lobby' && !confirm('Rời phòng khi trận đang diễn ra?')) return;
      const wasFight = phase !== 'lobby';
      send({ t: 'leave' }); resetAll();
      if (wasFight) { document.body.classList.remove('online-match'); if (HA.App) HA.App.show('scr-home'); }
      leaveFightView(); renderLobby(); return;
    }
    if (a === 'rematch') { send({ t: 'rematch', value: true }); setStatus('Đã xin đấu lại — chờ mọi người', 'ok'); return; }
    if (a === 'resultleave') {
      send({ t: 'leave' }); resetAll();
      document.body.classList.remove('online-match');
      if (HA.App) HA.App.show('scr-home');
      leaveFightView(); renderLobby(); return;
    }
    if (a === 'cfg') { renderConfig(); return; }
    if (a === 'howto') { openHowto(); return; }
    if (a === 'saveurl') {
      const v = ($('#ws-url') || {}).value || '';
      const r = cfg.setUrl(v);
      if (!r.ok) { setStatus(r.msg, 'bad'); return; }
      setStatus('Đã lưu ' + r.url, 'ok');
      if (ws) { try { ws.close(); } catch (e) {} }
      ws = null; connect();
      return;
    }
    if (a === 'retry') { if (ws) { try { ws.close(); } catch (e) {} } ws = null; connect(); return; }
  }

  function openHowto() {
    const b = $('#online-body');
    b.innerHTML = `<div class="online-box">
      <h3>CHƠI ONLINE QUA INTERNET</h3>
      <ol class="howto-list">
        <li>Chạy backend: <code>node server.js</code> (hoặc deploy lên VPS/Render/Fly có WSS).</li>
        <li>Frontend tĩnh có thể đặt trên GitHub Pages.</li>
        <li>Nhập địa chỉ <code>wss://…/ws</code> ở mục ĐỔI SERVER.</li>
        <li>Tạo phòng → gửi mã/link → bạn bè nhập mã.</li>
        <li>Chọn đội, đấu sĩ, sẵn sàng; chủ phòng bấm BẮT ĐẦU.</li>
      </ol>
      <p class="note">Không cần chung Wi-Fi. Mọi client kết nối ra ngoài tới server qua TLS; 4G và Wi-Fi đều đi chung một đường.</p>
      <div class="online-actions left"><button class="btn" data-on="back">← QUAY LẠI</button></div>
    </div>`;
  }

  document.addEventListener('change', e => {
    if (e.target.id === 'pick-char') {
      const ch = e.target.value, wp = ($('#pick-weapon') || {}).value || 'none';
      if (ch) send({ t: 'pick', char: ch, weapon: wp });
    }
    if (e.target.id === 'pick-weapon') {
      const ch = ($('#pick-char') || {}).value || (me && me.char);
      if (ch) send({ t: 'pick', char: ch, weapon: e.target.value });
    }
    if (e.target.id === 'pick-map') send({ t: 'map', map: e.target.value });
    if (e.target.dataset && e.target.dataset.rule) {
      const k = e.target.dataset.rule;
      const rules = {};
      if (k === 'friendlyFire' || k === 'fillCpu') rules[k] = e.target.value === '1';
      else rules[k] = +e.target.value;
      send({ t: 'rules', rules });
    }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-on="back"]');
    if (b && room) renderRoom();
  });

  // ---------- trận ----------
  function announce(text) {
    const a = $('#announce');
    if (!a) return;
    a.textContent = text; a.classList.remove('show'); void a.offsetWidth; a.classList.add('show');
    clearTimeout(announce._t);
    announce._t = setTimeout(() => a.classList.remove('show'), 1200);
  }
  function leaveFightView() {
    document.body.classList.remove('online-match');
    if (raf) cancelAnimationFrame(raf); raf = 0;
    const hud = $('#online-hud');
    if (hud) hud.classList.remove('show');
    $('#online-panel').classList.add('show');
  }
  function startFight(loadout, roomState) {
    if (roomState) room = roomState;
    closePanel();
    HA.App.show('scr-match');
    document.body.classList.add('online-match');
    $('#result').classList.remove('show');
    fighters.clear(); targets.clear(); order = [];
    for (const lo of loadout) {
      const ch = HA.CHARS[lo.char];
      if (!ch) continue;
      const f = new HA.Fighter(lo.char, lo.team === 'A' ? 0 : 1, false);
      f.weaponId = lo.weapon || 'none';
      f.maxHp = lo.hp || ch.hp;
      f.hp = f.maxHp;
      f.x = lo.team === 'A' ? -220 : 220;
      f.y = 0;
      f.facing = lo.team === 'A' ? 1 : -1;
      f._netPid = lo.pid;
      f._netName = lo.name;
      f._netTeam = lo.team;
      f._netSlot = lo.slot;
      f._netCpu = !!lo.isCpu;
      fighters.set(lo.pid, f);
      order.push(lo.pid);
      targets.set(lo.pid, { x: f.x, y: 0 });
    }
    me = me || { id: myId, team: 'A' };
    // me có thể chưa có sau reconnect → suy ra từ room
    if (room) {
      for (const t of ['A', 'B']) for (const p of room.teams[t]) if (p && p.id === myId) me = p;
    }
    buildHud();
    lastTs = 0; snap = null; seq = 0; lastInputAt = 0;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    announce('ROUND 1');
    updateLag();
  }
  function buildHud() {
    let hud = $('#online-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'online-hud';
      hud.className = 'online-hud';
      const m = $('#scr-match');
      m.insertBefore(hud, m.firstChild.nextSibling);
    }
    hud.classList.add('show');
    hud.innerHTML = `<div class="oh-side a"><div class="oh-title">ĐỘI A</div><div class="oh-list" id="oh-a"></div></div>
      <div class="oh-mid"><div class="oh-score" id="oh-score">0 – 0</div><div class="oh-round" id="oh-round">HIỆP 1</div><div class="oh-time" id="oh-time">99</div></div>
      <div class="oh-side b"><div class="oh-title">ĐỘI B</div><div class="oh-list" id="oh-b"></div></div>`;
    hudBuilt = true;
    renderHudSlots();
  }
  function renderHudSlots() {
    for (const t of ['A', 'B']) {
      const box = $('#oh-' + t.toLowerCase());
      if (!box) continue;
      box.innerHTML = order.filter(pid => {
        const f = fighters.get(pid); return f && f._netTeam === t;
      }).map(pid => {
        const f = fighters.get(pid);
        const mine = pid === myPid();
        return `<div class="oh-row ${mine ? 'me' : ''}" data-pid="${esc(pid)}">
          <div class="oh-name"><span>${esc(f._netName)}${f._netCpu ? ' · CPU' : ''}${mine ? ' · BẠN' : ''}</span><i class="oh-life" data-life="${esc(pid)}"></i></div>
          <div class="oh-hp"><i data-hp="${esc(pid)}"></i></div>
          <div class="oh-en"><i data-en="${esc(pid)}"></i></div>
        </div>`;
      }).join('');
    }
  }

  function onSnap(m, quiet) {
    if (!fighters.size) return;
    snap = m; lastSnapAt = performance.now();
    for (const s of m.p) {
      const f = fighters.get(s.id);
      if (!f) continue;
      targets.set(s.id, { x: s.x, y: s.y });
      f.facing = s.facing;
      f.hp = s.hp; f.maxHp = s.maxHp; f.energy = s.energy;
      f.state = s.state; f.blocking = s.blocking; f.hitstun = s.hitstun;
      f.combo = s.combo; f.weaponId = s.weapon || 'none';
      f.dead = !!s.dead;
      f.move = s.move ? { pose: s.move.pose, startup: s.move.startup, active: s.move.active, recovery: s.move.recovery, type: s.move.type } : null;
      f.moveFrame = s.frame || 0;
      f._netLives = s.lives; f._netRespawn = s.respawn;
      if (f.x === undefined || Math.abs(f.x - s.x) > 260) { f.x = s.x; f.y = s.y; }
    }
    if (m.ev && HA.VFX) {
      for (const e of m.ev) {
        if (seen.has(e.id)) continue;
        seen.add(e.id); eventsSeen++;
        HA.VFX.emit({
          eventId: 'n' + e.id, type: e.type, confirmed: true,
          severity: e.severity, x: e.x, y: e.y, facing: e.facing,
          color: e.element && HA.ELEMENTS[e.element] ? HA.ELEMENTS[e.element].color : '#fff',
          element: e.element, weapon: e.weapon, moveId: e.moveId, dmg: e.dmg, seed: e.seed
        });
      }
      if (seen.size > 600) seen.clear();
    }
    updateHud(m);
  }

  function updateHud(m) {
    if (!hudBuilt) return;
    for (const s of m.p) {
      const hp = $(`[data-hp="${cssEsc(s.id)}"]`);
      if (hp) hp.style.width = Math.max(0, Math.min(100, s.hp / s.maxHp * 100)) + '%';
      const en = $(`[data-en="${cssEsc(s.id)}"]`);
      if (en) en.style.width = Math.max(0, Math.min(100, s.energy)) + '%';
      const life = $(`[data-life="${cssEsc(s.id)}"]`);
      if (life) life.textContent = s.lives > 1 ? '×' + s.lives : (s.respawn > 0 ? s.respawn.toFixed(0) + 's' : '');
      const row = $(`.oh-row[data-pid="${cssEsc(s.id)}"]`);
      if (row) row.classList.toggle('dead', !!s.dead);
    }
    const sc = $('#oh-score');
    if (sc && m.score) sc.textContent = m.score.A + ' – ' + m.score.B;
    const rd = $('#oh-round');
    if (rd && m.round) rd.textContent = 'HIỆP ' + m.round;
    const tm = $('#oh-time');
    if (tm) tm.textContent = m.time > 0 ? Math.ceil(m.time) : '∞';
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function updateLag() {
    const el = $('#net-lag');
    if (!el) return;
    el.textContent = '● ' + (rtt || '--') + ' ms';
    el.className = 'net-lag' + (rtt > 180 ? ' bad' : rtt > 90 ? ' warn' : ' ok');
  }

  function loop(ts) {
    if (phase !== 'fight' && phase !== 'result') { raf = 0; return; }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    HA.FX.update(dt);
    sendInput();
    // nội suy
    for (const pid of order) {
      const f = fighters.get(pid);
      if (!f) continue;
      const t = targets.get(pid);
      if (t) {
        if (pid === myPid()) {
          // dự đoán cục bộ cho chính mình
          const it = localIntent();
          if (it.mx && f.hitstun <= 0 && !f.dead) {
            const sp = f.char && f.char.speed ? f.char.speed : 260;
            f.x += it.mx * sp * dt;
          }
          const err = t.x - f.x;
          if (Math.abs(err) > 120) f.x = t.x;
          else f.x += err * Math.min(1, dt * 7);
          f.y += (t.y - f.y) * Math.min(1, dt * 12);
        } else {
          const k = Math.min(1, dt * 16);
          f.x += (t.x - f.x) * k;
          f.y += (t.y - f.y) * k;
        }
      }
      f.animT += dt;
      if (f.dead) f.koT += dt;
    }
    render();
    raf = requestAnimationFrame(loop);
  }

  function localIntent() {
    let mx = stick.x, my = stick.y;
    if (keys['a'] || keys['arrowleft']) mx = -1;
    if (keys['d'] || keys['arrowright']) mx = 1;
    if (keys['w'] || keys['arrowup']) my = -1;
    if (keys['s'] || keys['arrowdown']) my = 1;
    return { mx, my, block: !!keys['s'] };
  }
  function sendInput() {
    if (phase !== 'fight') return;
    const it = localIntent();
    while (actions.length) {
      const a = actions.shift();
      send(Object.assign({ t: 'input', seq: ++seq, a }, it)); sentActions++;
    }
    const now = performance.now();
    if (now - lastInputAt >= 33) {
      lastInputAt = now;
      send(Object.assign({ t: 'input', seq: ++seq }, it));
    }
  }

  window.addEventListener('keydown', e => {
    if (phase !== 'fight') return;
    const k = e.key.toLowerCase();
    if (keys[k]) return;
    keys[k] = true;
    const map = { j: 'attack', k: 's1', l: 's2', i: 's3', u: 'ult', o: 'combo', ' ': 'jump', shift: 'dash', g: 'combo' };
    if (map[k] && actions.length < 12) actions.push(map[k]);
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { keys = {}; stick = { x: 0, y: 0 }; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys = {}; stick = { x: 0, y: 0 }; } });

  const stickEl = document.querySelector('#stick');
  if (stickEl) {
    let sid = null;
    const onMove = e => {
      const r = stickEl.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const max = r.width * 0.33, len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      const k = document.querySelector('#stick-knob');
      if (k) k.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
      HA.Online.setStick(Math.abs(dx / max) > 0.3 ? dx / max : 0, Math.abs(dy / max) > 0.3 ? dy / max : 0);
    };
    stickEl.addEventListener('pointerdown', e => {
      if (phase !== 'fight') return;
      sid = e.pointerId; try { stickEl.setPointerCapture(sid); } catch (err) {}
      onMove(e); e.preventDefault();
    });
    stickEl.addEventListener('pointermove', e => { if (e.pointerId === sid) { onMove(e); e.preventDefault(); } });
    const end = e => {
      if (sid !== null && e.pointerId !== sid) return;
      sid = null; HA.Online.setStick(0, 0);
      const k = document.querySelector('#stick-knob'); if (k) k.style.transform = 'translate(0,0)';
    };
    stickEl.addEventListener('pointerup', end);
    stickEl.addEventListener('pointercancel', end);
    stickEl.addEventListener('pointerleave', end);
  }

  // ---------- render ----------
  function render() {
    const c = $('#game-canvas');
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) {
      c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    }
    const ctx = c.getContext('2d');
    const W = r.width, H = r.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const map = HA.MAPS[room && room.map ? room.map : 'rooftop'] || HA.MAPS.rooftop;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, map.sky[0]); g.addColorStop(0.62, map.sky[1]); g.addColorStop(1, map.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // camera theo nhóm
    let minX = Infinity, maxX = -Infinity;
    for (const pid of order) {
      const f = fighters.get(pid);
      if (!f) continue;
      minX = Math.min(minX, f.x); maxX = Math.max(maxX, f.x);
    }
    if (!isFinite(minX)) { minX = -300; maxX = 300; }
    const span = Math.max(560, maxX - minX + 360);
    const scale = Math.min((W * 0.94) / 560, (W * 0.94) / span);
    const midX = (minX + maxX) / 2;
    const floorY = H * (W / H > 1.25 ? 0.72 : 0.66);

    // nền xa
    drawFar(ctx, W, H, map, floorY);

    ctx.save();
    ctx.translate(W / 2, floorY);
    ctx.scale(scale, scale);
    ctx.translate(-midX, 0);

    // sàn
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = map.accent; ctx.globalAlpha = 0.25; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(-1200, 0); ctx.lineTo(1200, 0); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 2; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-1200, 0); ctx.lineTo(1200, 0); ctx.stroke();
    ctx.restore();

    // bục
    for (const pf of (map.platforms || [])) {
      ctx.fillStyle = 'rgba(18,26,38,.94)';
      ctx.fillRect(pf.x - pf.w / 2, pf.y, pf.w, 12);
      ctx.fillStyle = map.accent;
      ctx.globalAlpha = 0.75; ctx.fillRect(pf.x - pf.w / 2, pf.y, pf.w, 2); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
      ctx.strokeRect(pf.x - pf.w / 2, pf.y, pf.w, 12);
    }

    HA.FX.drawBack(ctx);
    // vẽ theo y để che khuất đúng
    const sorted = order.map(pid => fighters.get(pid)).filter(Boolean).sort((a, b) => (a.y - b.y) || (a.x - b.x));
    for (const f of sorted) {
      // vòng đội
      ctx.save();
      ctx.globalAlpha = f.dead ? 0.25 : 0.55;
      ctx.strokeStyle = f._netTeam === 'A' ? '#4cc9ff' : '#ff5f7a';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(f.x, f.y + 1, 30, 8, 0, 0, 6.283); ctx.stroke();
      ctx.restore();
      f.draw(ctx, f.dead ? 0.55 : 1);
      // tên
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.font = '600 12px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f._netTeam === 'A' ? '#9fdcff' : '#ffb3c1';
      ctx.fillText(f._netName, f.x, f.y - 132);
      ctx.restore();
    }
    HA.FX.drawFront(ctx);
    ctx.restore();
  }

  function drawFar(ctx, W, H, m, floorY) {
    const A = m.accent;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.16, 4, W * 0.5, H * 0.16, W * 0.6);
    bg.addColorStop(0, A + '44'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, floorY);
    ctx.restore();
    ctx.fillStyle = 'rgba(6,10,18,.72)';
    if (m.theme === 'bamboo') {
      for (let i = 0; i < 9; i++) ctx.fillRect(i * (W / 8) - 4, floorY - 120 - (i % 3) * 22, 8, 120 + (i % 3) * 22);
    } else if (m.theme === 'crystal' || m.theme === 'ice') {
      for (let i = 0; i < 7; i++) {
        const x = W * (0.06 + i * 0.14), h = 60 + (i % 4) * 26;
        ctx.beginPath(); ctx.moveTo(x - 20, floorY); ctx.lineTo(x, floorY - h); ctx.lineTo(x + 20, floorY); ctx.closePath(); ctx.fill();
      }
    } else if (m.theme === 'neon') {
      for (let i = 0; i < 12; i++) {
        const bw = 26 + (i * 11) % 30, bh = 40 + (i * 17) % 90;
        ctx.fillRect(i * (W / 11), floorY - bh, bw, bh);
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const bw = 30 + (i * 13) % 40, bh = 30 + (i * 19) % 80;
        ctx.fillRect(i * (W / 9), floorY - bh, bw, bh);
      }
    }
    ctx.strokeStyle = A + '55';
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const x = (i * 97) % W, y = (i * 61) % Math.max(1, floorY - 10);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 12); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0, floorY, W, H - floorY);
  }

  // ---------- kết quả ----------
  function renderResult(m) {
    panel().classList.add('show');
    document.body.classList.add('modal-open');
    const d = m || resultData;
    const win = d ? (d.winnerTeam === myTeam() ? 'ĐỘI BẠN THẮNG' : d.winnerTeam ? 'ĐỘI BẠN THUA' : 'HOÀ') : 'KẾT THÚC';
    const stats = (d && d.stats) || [];
    const rows = stats.map(s => `<div class="res-row ${s.team === myTeam() ? 'me' : ''}">
        <b>${esc(s.name)}</b><span>${s.team}</span><i>${s.dmg} dmg</i><em>${s.hp}/${s.maxHp}</em></div>`).join('');
    $('#online-body').innerHTML = `
      <h3 class="result-title">${win}</h3>
      ${d && d.score ? `<p class="result-score">${d.score.A} – ${d.score.B}</p>` : ''}
      ${d && d.reason === 'time' ? '<p class="note">Hết thời gian — so tổng máu còn lại.</p>' : ''}
      <div class="res-table">${rows || '<p class="note">Không có dữ liệu.</p>'}</div>
      <div class="online-actions">
        <button class="btn btn-primary" data-on="rematch">ĐẤU LẠI</button>
        <button class="btn" data-on="resultleave">RỜI PHÒNG</button>
      </div>
      <p class="note">Đấu lại cần mọi người trong phòng cùng bấm.</p>`;
  }

  // ---------- khởi động ----------
  window.addEventListener('load', () => {
    const q = new URLSearchParams(location.search);
    const joinCode = (q.get('join') || '').toUpperCase();
    if (joinCode) {
      setTimeout(() => {
        openPanel();
        setTimeout(() => {
          if (connState === 'open') send({ t: 'join', code: joinCode, name: myName() });
          else {
            const iv = setInterval(() => {
              if (connState === 'open') { clearInterval(iv); send({ t: 'join', code: joinCode, name: myName() }); }
            }, 500);
            setTimeout(() => clearInterval(iv), 8000);
          }
        }, 400);
      }, 500);
    }
  });
})();
