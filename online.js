/* Hustle Arena — online.js — client phòng 1v1 qua server authoritative. */
(function () {
  'use strict';
  const HA = window.HA;
  const cfg = HA.ONLINE_CONFIG || { url: 'ws://localhost:8787', enabled: true, saved: {} };
  let ws = null, code = '', seat = -1, token = '', room = null, snap = null;
  let fighters = [null, null], lastHp = [0, 0], lastTick = 0, phase = 'lobby';
  let raf = null, lastTs = 0, keys = {}, stick = { x: 0, y: 0 }, press = {};
  let seq = 0, resultData = null;

  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  };

  function panel() {
    let p = $('#online-panel');
    if (!p) {
      p = el('div', 'modal online-panel');
      p.id = 'online-panel';
      p.innerHTML = `
        <div class="modal-card wide">
          <h2>PHÒNG ONLINE 1V1</h2>
          <p class="online-status" id="online-status">Chưa kết nối</p>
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

  function setStatus(s, bad) {
    const e = $('#online-status');
    if (e) { e.textContent = s; e.style.color = bad ? '#ff7a8a' : 'var(--c1)'; }
  }

  function open() {
    if (!cfg.enabled) { setStatus('Online bị tắt bằng ?offline=1', true); panel().classList.add('show'); return; }
    panel().classList.add('show');
    if (!ws || ws.readyState > 1) connect();
    renderLobby();
  }
  function close() { panel().classList.remove('show'); }
  HA.Online = { open, close, get connected() { return !!ws && ws.readyState === 1; } };

  function connect() {
    try { ws = new WebSocket(cfg.url); } catch (e) { setStatus('Không tạo được kết nối: ' + e.message, true); return; }
    setStatus('Đang kết nối ' + cfg.url + ' …');
    ws.onopen = () => {
      setStatus('Đã nối server · ' + cfg.url);
      if (cfg.saved.code && cfg.saved.token) send({ t: 'reconnect', code: cfg.saved.code, token: cfg.saved.token });
    };
    ws.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      handle(m);
    };
    ws.onclose = () => setStatus('Mất kết nối server', true);
    ws.onerror = () => setStatus('Lỗi kết nối — kiểm tra node server.js', true);
  }
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  function handle(m) {
    if (m.t === 'error') { setStatus(m.msg || m.code, true); return; }
    if (m.t === 'joined') {
      code = m.code; seat = m.seat; token = m.token; room = m.room;
      cfg.saved.code = code; cfg.saved.token = token;
      try { localStorage.setItem('ha_online', JSON.stringify(cfg.saved)); } catch (e) {}
      if (m.room && m.room.phase === 'fight' && m.room.p[0] && m.room.p[1] && m.room.p[0].char && m.room.p[1].char) {
        startFight(m.room.p.map(p => ({ id: p.char, name: HA.CHARS[p.char] ? HA.CHARS[p.char].name : p.char, color: HA.CHARS[p.char] ? HA.CHARS[p.char].color : '#fff' })));
      } else if (m.room && m.room.phase === 'result') {
        phase = 'result';
        panel().classList.add('show');
        $('#online-body').innerHTML = '<h3 style="text-align:center">TRẬN ĐÃ KẾT THÚC</h3><div class="online-actions"><button class="btn" data-on="leave">RỜI PHÒNG</button></div>';
      } else renderRoom();
      return;
    }
    if (m.t === 'joined_all' || m.t === 'room' || m.t === 'left') {
      room = m.room;
      if (phase === 'lobby' || phase === 'result') renderRoom();
      return;
    }
    if (m.t === 'start') {
      room = m.room;
      phase = 'fight';
      resultData = null;
      startFight(m.chars);
      return;
    }
    if (m.t === 'fight') { announce('FIGHT!'); return; }
    if (m.t === 'snap') { snap = m; applySnap(); return; }
    if (m.t === 'result') {
      resultData = m;
      phase = 'result';
      showResult(m);
      return;
    }
    if (m.t === 'left_ok') { resetAll(); renderLobby(); return; }
  }

  function resetAll() {
    code = ''; seat = -1; token = ''; room = null; snap = null;
    cfg.saved = { code: '', token: '' };
    try { localStorage.removeItem('ha_online'); } catch (e) {}
    phase = 'lobby';
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    document.body.classList.remove('online-match');
  }

  function charOptions(sel) {
    return '<option value="">— Chọn đấu sĩ —</option>' + HA.ROSTER.map(id => {
      const c = HA.CHARS[id];
      return `<option value="${id}" ${sel === id ? 'selected' : ''}>${c.name} · ${c.title}</option>`;
    }).join('');
  }
  function mapOptions(sel) {
    return HA.MAPLIST.map(id => `<option value="${id}" ${sel === id ? 'selected' : ''}>${HA.MAPS[id].name}</option>`).join('');
  }

  function renderLobby() {
    phase = 'lobby';
    const b = $('#online-body');
    b.innerHTML = `
      <div class="online-grid">
        <div class="online-box">
          <h3>TẠO PHÒNG</h3>
          <button class="btn btn-primary wide" data-on="create">TẠO PHÒNG MỚI</button>
          <p class="note">Bạn sẽ làm chủ phòng, có thể đổi sân.</p>
        </div>
        <div class="online-box">
          <h3>THAM GIA</h3>
          <input id="join-code" class="online-input" maxlength="5" placeholder="MÃ PHÒNG" autocomplete="off">
          <button class="btn wide" data-on="join">VÀO PHÒNG</button>
        </div>
      </div>`;
  }

  function renderRoom() {
    if (!room) { renderLobby(); return; }
    const b = $('#online-body');
    const me = room.p[seat], other = room.p[1 - seat];
    const isHost = seat === 0;
    b.innerHTML = `
      <div class="online-code">MÃ PHÒNG <b>${room.code}</b>
        <button class="btn" data-on="copy">SAO CHÉP</button>
      </div>
      <div class="online-grid">
        <div class="online-box">
          <h3>${me ? me.name : 'BẠN'}</h3>
          <select id="pick-char" class="online-input">${charOptions(me && me.char)}</select>
          <button class="btn ${me && me.ready ? 'ready-on' : ''} wide" data-on="ready">${me && me.ready ? 'ĐÃ SẴN SÀNG' : 'SẴN SÀNG'}</button>
        </div>
        <div class="online-box">
          <h3>${other ? other.name : 'ĐỢI ĐỐI THỦ'}</h3>
          <p class="online-big">${other ? (other.ready ? 'SẴN SÀNG' : 'ĐANG CHỌN') : '…'}</p>
          <p class="note">${other ? (other.char ? HA.CHARS[other.char].name : 'Chưa chọn nhân vật') : 'Chia mã phòng cho bạn bè'}</p>
        </div>
      </div>
      <div class="online-map">
        <label>SÂN ĐẤU ${isHost ? '' : '(chủ phòng đổi)'}</label>
        <select id="pick-map" class="online-input" ${isHost ? '' : 'disabled'}>${mapOptions(room.map)}</select>
      </div>
      <div class="online-actions">
        <button class="btn" data-on="leave">RỜI PHÒNG</button>
      </div>`;
  }

  function action(a, btn) {
    if (a === 'create') { send({ t: 'create', name: 'P1' }); return; }
    if (a === 'join') {
      const v = ($('#join-code') || {}).value || '';
      if (v.trim().length < 4) { setStatus('Nhập mã phòng 5 ký tự', true); return; }
      send({ t: 'join', code: v.trim().toUpperCase(), name: 'P2' });
      return;
    }
    if (a === 'copy') {
      const t = code;
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => setStatus('Đã copy mã ' + t), () => setStatus('Mã: ' + t));
      else setStatus('Mã: ' + t);
      return;
    }
    if (a === 'ready') {
      const sel = $('#pick-char');
      const ch = sel ? sel.value : '';
      if (ch) send({ t: 'pick', char: ch });
      const me = room && room.p[seat];
      send({ t: 'ready', value: !(me && me.ready) });
      return;
    }
    if (a === 'map') { const s = $('#pick-map'); if (s) send({ t: 'map', map: s.value }); return; }
    if (a === 'leave') { send({ t: 'leave' }); return; }
    if (a === 'rematch') { send({ t: 'rematch', value: true }); setStatus('Đã gửi rematch'); return; }
  }

  document.addEventListener('change', e => {
    if (e.target.id === 'pick-char') send({ t: 'pick', char: e.target.value });
    if (e.target.id === 'pick-map') send({ t: 'map', map: e.target.value });
  });

  function announce(text) {
    const a = $('#announce');
    if (!a) return;
    a.textContent = text;
    a.classList.remove('show');
    void a.offsetWidth;
    a.classList.add('show');
    setTimeout(() => a.classList.remove('show'), 1200);
  }

  function startFight(chars) {
    close();
    HA.App.show('scr-match');
    document.body.classList.add('online-match');
    fighters = chars.map((c, i) => {
      const f = new HA.Fighter(c.id, i, false);
      f.x = i === 0 ? -180 : 180;
      f.facing = i === 0 ? 1 : -1;
      return f;
    });
    lastHp = [chars[0] ? chars[0].hp : 1000, chars[1] ? chars[1].hp : 1000];
    const c1 = HA.CHARS[chars[0].id], c2 = HA.CHARS[chars[1].id];
    document.documentElement.style.setProperty('--c1', c1.color);
    document.documentElement.style.setProperty('--c2', c2.color);
    document.documentElement.style.setProperty('--skill', c1.color);
    $('#hn1').textContent = c1.name.toUpperCase();
    $('#hn2').textContent = c2.name.toUpperCase();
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
      f.x = s.x; f.y = s.y; f.facing = s.facing;
      f.hp = s.hp; f.energy = s.energy;
      f.state = s.state;
      f.blocking = s.blocking;
      f.hitstun = s.hitstun;
      f.move = s.atk ? { startup: 5, active: 7, recovery: 10, pose: 'slashH' } : null;
      f.moveFrame = s.frame || 0;
      if (lastHp[i] !== undefined && s.hp < lastHp[i]) {
        HA.FX.hit(s.x + f.facing * 20, s.y - 66, f.char.color, 26, f.facing);
      }
      lastHp[i] = s.hp;
    }
    $('#hp1').style.width = (snap.p[0].hp / snap.p[0].maxHp * 100) + '%';
    $('#hp2').style.width = (snap.p[1].hp / snap.p[1].maxHp * 100) + '%';
    $('#en1').style.width = snap.p[0].energy + '%';
    $('#en2').style.width = snap.p[1].energy + '%';
    $('#timer').textContent = Math.ceil(snap.time);
  }

  function loop(ts) {
    if (phase !== 'fight' && phase !== 'result') return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    HA.FX.update(dt);
    sendInput(dt);
    render(dt);
    raf = requestAnimationFrame(loop);
  }

  function sendInput(dt) {
    if (phase !== 'fight') return;
    let mx = stick.x, my = stick.y;
    if (keys['a'] || keys['arrowleft']) mx = -1;
    if (keys['d'] || keys['arrowright']) mx = 1;
    if (keys['w'] || keys['arrowup']) my = -1;
    if (keys['s'] || keys['arrowdown']) my = 1;
    const held = {
      mx, my, block: !!keys['s'],
      attack: !!press.attack, s1: !!press.s1, s2: !!press.s2, s3: !!press.s3,
      ult: !!press.ult, combo: !!press.combo, jump: !!press.jump, dash: !!press.dash
    };
    send(Object.assign({ t: 'input', seq: ++seq }, held));
    press = {};
  }

  window.addEventListener('keydown', e => {
    if (phase !== 'fight') return;
    const k = e.key.toLowerCase();
    if (keys[k]) return;
    keys[k] = true;
    const map = { j: 'attack', k: 's1', l: 's2', i: 's3', u: 'ult', o: 'combo', ' ': 'jump', shift: 'dash' };
    if (map[k]) press[map[k]] = true;
    if (k === 'escape') { send({ t: 'leave' }); close(); }
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { keys = {}; stick = { x: 0, y: 0 }; });

  // joystick riêng cho online (app.js bỏ qua khi không có match local)
  const onlineStick = document.querySelector('#stick');
  if (onlineStick) {
    let sid = null;
    const onMove = e => {
      const r = onlineStick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const max = r.width * 0.33, len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      const k = document.querySelector('#stick-knob');
      if (k) k.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
      stick.x = Math.abs(dx / max) > 0.3 ? dx / max : 0;
      stick.y = Math.abs(dy / max) > 0.3 ? dy / max : 0;
    };
    onlineStick.addEventListener('pointerdown', e => {
      if (phase !== 'fight') return;
      sid = e.pointerId;
      try { onlineStick.setPointerCapture(sid); } catch (err) {}
      onMove(e); e.preventDefault();
    });
    onlineStick.addEventListener('pointermove', e => { if (e.pointerId === sid) { onMove(e); e.preventDefault(); } });
    const end = e => {
      if (sid !== null && e.pointerId !== sid) return;
      sid = null; stick = { x: 0, y: 0 };
      const k = document.querySelector('#stick-knob');
      if (k) k.style.transform = 'translate(0,0)';
    };
    onlineStick.addEventListener('pointerup', end);
    onlineStick.addEventListener('pointercancel', end);
  }

  // dùng chung nút cảm ứng: đọc trạng thái/joystick của Match nếu có
  setInterval(() => {
    const m = window.HA.Match;
    if (m && m.stick && phase === 'fight') {
      if (m.stick.active) { stick.x = m.stick.x; stick.y = m.stick.y; }
      else stick = { x: 0, y: 0 };
    }
  }, 40);

  const origPress = HA.Match.press;
  HA.Match.press = function (who, action, dir) {
    if (phase === 'fight') {
      if (action === 's1' || action === 's2' || action === 's3' || action === 'ult' ||
          action === 'combo' || action === 'attack' || action === 'jump' || action === 'dash') press[action] = true;
      return;
    }
    return origPress.apply(this, arguments);
  };

  function render(dt) {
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
    const mid = (a.x + b.x) / 2;
    const dist = Math.abs(a.x - b.x);
    const zoom = Math.max(0.65, Math.min(1, 1.1 - dist / 2400));
    const s = (W * zoom) / (W / H > 1.25 ? 860 : 480);
    const floorY = H * (W / H > 1.25 ? 0.71 : 0.63);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(s, s);
    ctx.translate(-mid, -(H * (0.5 - (W / H > 1.25 ? 0.71 : 0.63)) / s));

    // sàn
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = m.accent; ctx.globalAlpha = 0.28; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(-950, 0); ctx.lineTo(950, 0); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 2.4; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-950, 0); ctx.lineTo(950, 0); ctx.stroke();
    ctx.restore();

    a.animT += dt; b.animT += dt;
    a.draw(ctx, 1); b.draw(ctx, 1);
    HA.FX.drawFront(ctx);
    ctx.restore();
  }

  function showResult(m) {
    const win = m.winner === seat ? 'BẠN THẮNG' : m.winner < 0 ? 'HOÀ' : 'BẠN THUA';
    const p = panel();
    p.classList.add('show');
    const b = $('#online-body');
    b.innerHTML = `
      <h3 style="text-align:center;font-size:28px">${win}</h3>
      <p style="text-align:center">Sát thương: ${m.stats[seat].dmg} · Máu còn: ${m.stats[seat].hp}</p>
      <div class="online-actions">
        <button class="btn btn-primary" data-on="rematch">REMATCH</button>
        <button class="btn" data-on="leave">RỜI PHÒNG</button>
      </div>`;
  }
})();
