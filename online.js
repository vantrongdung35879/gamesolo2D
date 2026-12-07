/* Hustle Arena — online.js — client phòng 1v1 (server authoritative). */
(function () {
  'use strict';
  const HA = window.HA;
  const cfg = HA.ONLINE_CONFIG;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  let ws = null, code = '', seat = -1, token = '', room = null, snap = null, prevSnap = null;
  let fighters = [null, null], lastHp = [0, 0], phase = 'lobby', connState = 'idle';
  let raf = null, lastTs = 0, keys = {}, stick = { x: 0, y: 0 }, actions = [];
  let seq = 0, lastSnapAt = 0, reconnectTimer = null, graceLeft = 0, sentActions = 0, eventsSeen = 0;
  let rtt = 0, pingTimer = null, lastInputSent = 0;

  function panel() {
    let p = $('#online-panel');
    if (!p) {
      p = document.createElement('div');
      p.className = 'modal online-panel';
      p.id = 'online-panel';
      p.innerHTML = `<div class="modal-card wide">
        <h2>PHÒNG ONLINE 1V1</h2>
        <p class="online-status" id="online-status"></p>
        <div id="online-body"></div>
      </div>`;
      document.body.appendChild(p);
      p.addEventListener('click', e => {
        const b = e.target.closest('[data-on]');
        if (b) action(b.dataset.on, b);
      });
    }
    return p;
  }
  function setStatus(s, kind) {
    const e = $('#online-status');
    if (!e) return;
    e.textContent = s;
    e.className = 'online-status' + (kind ? ' st-' + kind : '');
  }
  function open() {
    panel().classList.add('show');
    if (!cfg.enabled) { setStatus('Online đang tắt bằng ?offline=1', 'bad'); renderConfig(); return; }
    if (!cfg.url) { setStatus(cfg.statusText(), 'warn'); renderConfig(); return; }
    if (!ws || ws.readyState > 1) { renderLobby(); connect(); }
    else if (phase === 'lobby') renderLobby();
  }
  function close() { panel().classList.remove('show'); }
  HA.Online = {
    open, close,
    get connected() { return connState === 'open'; },
    press(a) { if (phase === 'fight' && actions.length < 12) actions.push(a); },
    debug() { return { phase, seat, code, snap, room, connState, sentActions, eventsSeen, rtt }; },
    setStick(x, y) { stick.x = x || 0; stick.y = y || 0; }
  };

  // ---------- kết nối ----------
  function connect() {
    if (!cfg.url) { renderConfig(); return; }
    try { ws = new WebSocket(cfg.url); } catch (e) { setStatus('Không tạo được WebSocket: ' + e.message, 'bad'); return; }
    connState = 'connecting';
    setStatus('Đang kết nối ' + cfg.url + ' …', 'warn');
    ws.onopen = () => {
      connState = 'open';
      setStatus('Đã kết nối server · đang kiểm tra…', 'ok');
      fetch(cfg.url.replace(/^ws/, 'http').replace(/\/ws$/, '') + '/health')
        .then(r => r.json()).then(j => {
          if (j && j.ok) setStatus('Server OK · ' + j.chars + ' đấu sĩ · ' + j.weapons + ' vũ khí', 'ok');
          else setStatus('Server phản hồi lạ', 'warn');
        }).catch(() => setStatus('Đã nối WebSocket nhưng không đọc được /health', 'warn'));
      if (cfg.saved.code && cfg.saved.token) send({ t: 'reconnect', code: cfg.saved.code, token: cfg.saved.token });
      else if (phase === 'lobby' && !code) renderLobby();
    };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } handle(m); };
    ws.onclose = () => {
      if (connState === 'open') setStatus('Mất kết nối server', 'bad');
      connState = 'closed';
      if (phase === 'fight') {
        graceLeft = 30;
        if (!reconnectTimer) reconnectTimer = setInterval(() => {
          graceLeft--;
          setStatus('Mất kết nối · còn ' + graceLeft + 's để reconnect', 'bad');
          if (graceLeft <= 0) { clearInterval(reconnectTimer); reconnectTimer = null; phase = 'lobby'; renderConfig(); }
        }, 1000);
      }
    };
    ws.onerror = () => setStatus('Lỗi kết nối tới ' + cfg.url + '. Kiểm tra server đã chạy chưa.', 'bad');
  }
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  function handle(m) {
    if (m.t === 'error') { setStatus(m.msg || m.code, 'bad'); return; }
    if (m.t === 'ping') { send({ t: 'pong', ts: m.ts || 0 }); return; }
    if (m.t === 'pong') { if (m.ts) rtt = Math.round(performance.now() - m.ts); updateLagBadge(); return; }
    if (m.t === 'joined') {
      code = m.code; seat = m.seat; token = m.token; room = m.room;
      cfg.saved.code = code; cfg.saved.token = token;
      try { localStorage.setItem('ha_online', JSON.stringify(cfg.saved)); } catch (e) {}
      if (room && room.phase === 'fight') { startFight(room.p); }
      else if (room && room.phase === 'result') { phase = 'result'; renderResult(); }
      else { phase = 'lobby'; renderRoom(); }
      return;
    }
    if (m.t === 'room' || m.t === 'joined_all') {
      room = m.room;
      if (phase === 'lobby') renderRoom();
      if (m.note) setStatus(m.note, 'warn');
      return;
    }
    if (m.t === 'start') { phase = 'fight'; resultData = null; startFight(m.loadout); return; }
    if (m.t === 'fight') { announce('FIGHT!'); return; }
    if (m.t === 'snap') {
      prevSnap = snap; snap = m; lastSnapAt = performance.now(); applySnap();
      if (m.ev && window.HA.VFX) {
        for (const e of m.ev) {
          eventsSeen++;
          window.HA.VFX.emit({
            eventId: 'net' + e.id, type: e.type, confirmed: e.confirmed,
            severity: e.severity, x: e.x, y: e.y, facing: e.facing,
            color: e.element ? (HA.ELEMENTS[e.element] ? HA.ELEMENTS[e.element].color : '#fff') : '#fff',
            element: e.element, weapon: e.weapon, moveId: e.moveId,
            dmg: e.dmg, seed: e.seed, shake: e.severity === 'heavy' ? 6 : 0
          });
        }
      }
      return;
    }
    if (m.t === 'result') { phase = 'result'; resultData = m; renderResult(m); return; }
    if (m.t === 'left_ok') { resetAll(); renderLobby(); return; }
  }
  let resultData = null;

  function resetAll() {
    code = ''; seat = -1; token = ''; room = null; snap = null; prevSnap = null;
    cfg.saved = { code: '', token: '' };
    try { localStorage.removeItem('ha_online'); } catch (e) {}
    phase = 'lobby';
    if (raf) cancelAnimationFrame(raf); raf = null;
    if (reconnectTimer) { clearInterval(reconnectTimer); reconnectTimer = null; }
    document.body.classList.remove('online-match');
  }

  // ---------- UI ----------
  function renderConfig() {
    const b = $('#online-body');
    b.innerHTML = `
      <div class="online-box">
        <h3>ĐỊA CHỈ WEBSOCKET</h3>
        <input id="ws-url" class="online-input" placeholder="wss://ten-mien-cua-ban/ws" value="${cfg.url ? cfg.url.replace(/"/g, '') : ''}">
        <div class="online-actions" style="justify-content:flex-start">
          <button class="btn btn-primary" data-on="saveurl">LƯU & KẾT NỐI</button>
          <button class="btn" data-on="retry">KẾT NỐI LẠI</button>
        </div>
        <p class="note">Local: ws://localhost:8787 · Internet: wss://domain/ws. Trang HTTPS không dùng được ws://.</p>
      </div>`;
  }
  function renderLobby() {
    phase = 'lobby';
    const b = $('#online-body');
    b.innerHTML = `
      <div class="online-grid">
        <div class="online-box">
          <h3>TẠO PHÒNG</h3>
          <button class="btn btn-primary wide" data-on="create">TẠO PHÒNG MỚI</button>
          <p class="note">Bạn là chủ phòng, có thể đổi sân.</p>
        </div>
        <div class="online-box">
          <h3>THAM GIA</h3>
          <input id="join-code" class="online-input" maxlength="5" placeholder="MÃ PHÒNG" autocomplete="off">
          <button class="btn wide" data-on="join">VÀO PHÒNG</button>
        </div>
      </div>
      <div class="online-actions"><button class="btn" data-on="cfg">ĐỔI ĐỊA CHỈ SERVER</button></div>`;
  }
  function weaponOptions(sel) {
    return Object.values(HA.WEAPONS).map(w => `<option value="${w.id}" ${sel === w.id ? 'selected' : ''}>${w.name}</option>`).join('');
  }
  function renderRoom() {
    if (!room) { renderLobby(); return; }
    const b = $('#online-body');
    const me = room.p[seat], other = room.p[1 - seat];
    const isHost = room.host === seat;
    const myChar = me && me.char ? HA.CHARS[me.char] : null;
    const info = me && me.char ? HA.weaponInfo(me.char, me.weapon || 'none') : null;
    b.innerHTML = `
      <div class="online-code">MÃ PHÒNG <b>${room.code}</b>
        <button class="btn" data-on="copy">SAO CHÉP</button>
      </div>
      <div class="online-grid">
        <div class="online-box">
          <h3>${escapeHtml(me ? me.name : 'BẠN')}</h3>
          <select id="pick-char" class="online-input"><option value="">— Chọn đấu sĩ —</option>
            ${HA.ROSTER.map(id => `<option value="${id}" ${me && me.char === id ? 'selected' : ''}>${HA.CHARS[id].name}</option>`).join('')}
          </select>
          <select id="pick-weapon" class="online-input">${weaponOptions(me ? me.weapon : 'none')}</select>
          <p class="note">${info ? info.label + ' · ' + info.note : 'Chọn nhân vật và vũ khí'}</p>
          <button class="btn ${me && me.ready ? 'ready-on' : ''} wide" data-on="ready">${me && me.ready ? 'ĐÃ SẴN SÀNG' : 'SẴN SÀNG'}</button>
        </div>
        <div class="online-box">
          <h3>${escapeHtml(other ? other.name : 'ĐỢI ĐỐI THỦ')}</h3>
          <p class="online-big">${other ? (other.ready ? 'SẴN SÀNG' : 'ĐANG CHỌN') : '…'}</p>
          <p class="note">${other && other.char ? HA.CHARS[other.char].name + ' · ' + (HA.WEAPONS[other.weapon] ? HA.WEAPONS[other.weapon].name : 'Không dùng') : 'Chia mã phòng cho bạn bè'}</p>
        </div>
      </div>
      <div class="online-map">
        <label>SÂN ĐẤU ${isHost ? '' : '(chủ phòng đổi)'}</label>
        <select id="pick-map" class="online-input" ${isHost ? '' : 'disabled'}>
          ${HA.MAPLIST.map(id => `<option value="${id}" ${room.map === id ? 'selected' : ''}>${HA.MAPS[id].name}</option>`).join('')}
        </select>
      </div>
      <div class="online-actions"><button class="btn" data-on="leave">RỜI PHÒNG</button></div>`;
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function action(a) {
    if (a === 'create') { send({ t: 'create', name: 'P1' }); return; }
    if (a === 'join') {
      const v = ($('#join-code') || {}).value || '';
      if (v.trim().length < 4) { setStatus('Nhập mã phòng 5 ký tự', 'bad'); return; }
      send({ t: 'join', code: v.trim().toUpperCase(), name: 'P2' }); return;
    }
    if (a === 'copy') { if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => setStatus('Đã copy mã ' + code, 'ok')); else setStatus('Mã: ' + code, 'warn'); return; }
    if (a === 'ready') {
      const ch = ($('#pick-char') || {}).value, wp = ($('#pick-weapon') || {}).value || 'none';
      if (!ch) { setStatus('Chọn nhân vật trước', 'bad'); return; }
      send({ t: 'pick', char: ch, weapon: wp });
      send({ t: 'ready', value: !(room && room.p[seat] && room.p[seat].ready) });
      return;
    }
    if (a === 'leave') { send({ t: 'leave' }); return; }
    if (a === 'rematch') { send({ t: 'rematch', value: true }); setStatus('Đã gửi yêu cầu rematch', 'ok'); return; }
    if (a === 'cfg') { renderConfig(); return; }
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
  document.addEventListener('change', e => {
    if (e.target.id === 'pick-char') {
      const ch = e.target.value, wp = ($('#pick-weapon') || {}).value || 'none';
      if (ch) send({ t: 'pick', char: ch, weapon: wp });
    }
    if (e.target.id === 'pick-weapon') {
      const ch = ($('#pick-char') || {}).value, wp = e.target.value;
      if (ch) send({ t: 'pick', char: ch, weapon: wp });
    }
    if (e.target.id === 'pick-map') send({ t: 'map', map: e.target.value });
  });

  // ---------- trận ----------
  function announce(text) {
    const a = $('#announce');
    if (!a) return;
    a.textContent = text; a.classList.remove('show'); void a.offsetWidth; a.classList.add('show');
    setTimeout(() => a.classList.remove('show'), 1200);
  }
  function startFight(loadout) {
    close();
    HA.App.show('scr-match');
    document.body.classList.add('online-match');
    const lo = loadout || (room ? room.p : []);
    fighters = [0, 1].map(i => {
      const info = lo[i];
      if (!info) return null;
      const f = new HA.Fighter(info.id || info.char, i, false);
      f.weaponId = info.weapon || 'none';
      f.x = i === 0 ? -180 : 180; f.facing = i === 0 ? 1 : -1;
      return f;
    });
    const a = fighters[0], b = fighters[1];
    if (a && b) {
      lastHp = [a.maxHp, b.maxHp];
      document.documentElement.style.setProperty('--c1', a.char.color);
      document.documentElement.style.setProperty('--c2', b.char.color);
      document.documentElement.style.setProperty('--skill', a.char.color);
      $('#hn1').textContent = a.char.name.toUpperCase();
      $('#hn2').textContent = b.char.name.toUpperCase();
    }
    lastTs = 0;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    announce('ROUND 1');
  }

  function applySnap() {
    if (!snap || !fighters[0] || !fighters[1]) return;
    for (let i = 0; i < 2; i++) {
      const s = snap.p[i], f = fighters[i];
      if (!s || !f) continue;
      f.tx = s.x; f.ty = s.y;
      if (f.x === undefined) { f.x = s.x; f.y = s.y; f.px = s.x; f.py = s.y; }
      f.facing = s.facing;
      f.hp = s.hp; f.energy = s.energy;
      f.state = s.state;
      f.blocking = s.blocking;
      f.hitstun = s.hitstun;
      f.combo = s.combo;
      f.weaponId = s.weapon || 'none';
      f.move = s.move ? { pose: s.move.pose, startup: s.move.startup, active: s.move.active, recovery: s.move.recovery, type: s.move.type } : null;
      f.moveFrame = s.frame || 0;
      lastHp[i] = s.hp;
    }
    const p0 = snap.p[0], p1 = snap.p[1];
    $('#hp1').style.width = (p0.hp / p0.maxHp * 100) + '%';
    $('#hp2').style.width = (p1.hp / p1.maxHp * 100) + '%';
    $('#en1').style.width = p0.energy + '%';
    $('#en2').style.width = p1.energy + '%';
    $('#timer').textContent = Math.ceil(snap.time);
  }

  function loop(ts) {
    if (phase !== 'fight' && phase !== 'result') return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    HA.FX.update(dt);
    sendInput();
    // dự đoán nội bộ cho nhân vật của mình: di chuyển ngay theo input,
    // rồi hòa vào vị trí server. Nhân vật đối thủ chỉ nội suy.
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (!f || f.tx === undefined) continue;
      if (i === seat) {
        const me = localIntent();
        if (me.mx && f.hitstun <= 0) {
          const sp = (f.char && f.char.speed ? f.char.speed : 260);
          f.x += me.mx * sp * dt;
        }
        const err = f.tx - f.x;
        if (Math.abs(err) > 110) f.x = f.tx;
        else f.x += err * Math.min(1, dt * 7);
        f.y += (f.ty - f.y) * Math.min(1, dt * 12);
      } else {
        f.x += (f.tx - f.x) * Math.min(1, dt * 18);
        f.y += (f.ty - f.y) * Math.min(1, dt * 18);
      }
      f.animT += dt;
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
    let mx = stick.x, my = stick.y;
    if (keys['a'] || keys['arrowleft']) mx = -1;
    if (keys['d'] || keys['arrowright']) mx = 1;
    if (keys['w'] || keys['arrowup']) my = -1;
    if (keys['s'] || keys['arrowdown']) my = 1;
    const base = { t: 'input', mx, my, block: !!keys['s'] };
    // action gửi ngay lập tức để không mất edge
    while (actions.length) {
      const a = actions.shift();
      const msg = Object.assign({ seq: ++seq }, base);
      msg[a] = true;
      send(msg); sentActions++;
    }
    // trạng thái liên tục (hướng/đỡ) gửi 30Hz, đủ chính xác mà không ngập rate limit
    const now = performance.now();
    if (now - lastInputSent >= 33) {
      lastInputSent = now;
      send(Object.assign({ seq: ++seq }, base));
    }
  }

  window.addEventListener('keydown', e => {
    if (phase !== 'fight') return;
    const k = e.key.toLowerCase();
    if (keys[k]) return;
    keys[k] = true;
    const map = { j: 'attack', k: 's1', l: 's2', i: 's3', u: 'ult', o: 'combo', ' ': 'jump', shift: 'dash' };
    if (map[k] && actions.length < 12) actions.push(map[k]);
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { keys = {}; stick = { x: 0, y: 0 }; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys = {}; stick = { x: 0, y: 0 }; } });

  // joystick online (app.js bỏ qua khi không có match local)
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
    const m = HA.MAPS[room && room.map ? room.map : 'rooftop'] || HA.MAPS.rooftop;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, m.sky[0]); g.addColorStop(0.6, m.sky[1]); g.addColorStop(1, m.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const a = fighters[0], b = fighters[1];
    if (!a || !b || !snap) return;
    const mid = (a.x + b.x) / 2, dist = Math.abs(a.x - b.x);
    const zoom = Math.max(0.65, Math.min(1, 1.1 - dist / 2400));
    const s = (W * zoom) / (W / H > 1.25 ? 860 : 480);
    const floorRatio = W / H > 1.25 ? 0.71 : 0.63;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(s, s);
    ctx.translate(-mid, -(H * (0.5 - floorRatio) / s));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = m.accent; ctx.globalAlpha = 0.28; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(-950, 0); ctx.lineTo(950, 0); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 2.4; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-950, 0); ctx.lineTo(950, 0); ctx.stroke();
    ctx.restore();
    a.draw(ctx, 1); b.draw(ctx, 1);
    HA.FX.drawFront(ctx);
    ctx.restore();
  }

  function renderResult(m) {
    panel().classList.add('show');
    const win = !m ? '' : m.winner === seat ? 'BẠN THẮNG' : m.winner < 0 ? 'HOÀ' : 'BẠN THUA';
    const st = m && m.stats && m.stats[seat] ? m.stats[seat] : { dmg: 0, hp: 0 };
    $('#online-body').innerHTML = `
      <h3 style="text-align:center;font-size:26px">${win}</h3>
      ${m && m.forfeit ? '<p class="note" style="text-align:center">Đối thủ đã rời trận</p>' : ''}
      <p style="text-align:center">Sát thương: ${st.dmg} · Máu còn: ${st.hp}</p>
      <div class="online-actions">
        <button class="btn btn-primary" data-on="rematch">REMATCH</button>
        <button class="btn" data-on="leave">RỜI PHÒNG</button>
      </div>`;
  }
})();
