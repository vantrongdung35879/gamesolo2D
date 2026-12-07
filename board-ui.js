/* Hustle Arena — board-ui.js
 * UI & hiệu ứng cho Cờ tướng / Cờ vua / Cờ lật. Không can thiệp trận đấu đối kháng.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  let type = 'xiangqi', mode = 'ai', st = null, selected = null, legal = [];
  let canvas = null, ctx = null, dpr = 1, cell = 40, ox = 0, oy = 0;
  let raf = 0, last = 0, particles = [], rings = [], labels = [], flips = [], slides = [], banner = null;
  let thinking = false, hints = [], moveLog = [];
  let online = null;

  function screen() { return $('#scr-board'); }
  function active() { return screen() && screen().classList.contains('active'); }

  function open(game) {
    if (game) type = game;
    $('#board-mode-pill').textContent = mode === 'ai' ? 'Chơi với máy' : mode === 'local' ? 'Hai người cùng máy' : 'Online 1v1';
    $$('#board-mode-seg button').forEach(b => b.classList.toggle('on', b.dataset.bmode === mode));
    $('#board-online').classList.toggle('show', mode === 'online');
    renderGameChips();
    newGame();
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  function close() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function renderGameChips() {
    $('#board-games').innerHTML = HA.Board.GAMES.map(g =>
      `<button class="board-game ${g.id === type ? 'on' : ''}" data-bg="${g.id}">${g.name}</button>`).join('');
    $$('#board-games .board-game').forEach(b => b.addEventListener('click', () => {
      type = b.dataset.bg; open(); HA.Audio && HA.Audio.sfx('ui');
    }));
  }

  function newGame() {
    st = HA.Board.createGame(type);
    selected = null; legal = []; hints = []; moveLog = []; thinking = false;
    particles = []; rings = []; labels = []; flips = [];
    $('#board-moves').innerHTML = '';
    setupCanvas();
    updateInfo();
    if (mode === 'online' && online) online.reset && online.reset();
  }

  function setupCanvas() {
    canvas = canvas || $('#board-canvas');
    if (!canvas || !st) return;
    const maxW = canvas.parentElement ? canvas.parentElement.clientWidth : 520;
    const maxH = Math.max(280, window.innerHeight - 190);
    const w = Math.max(260, Math.min(maxW || 520, maxH * st.w / st.h));
    canvas.style.width = w + 'px';
    canvas.style.aspectRatio = st.w + '/' + st.h;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const h = w * st.h / st.w;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = Math.min(w / (st.w + 1), h / (st.h + 1));
    ox = (w - cell * (st.w - 1)) / 2;
    oy = (h - cell * (st.h - 1)) / 2;
  }

  function px(x) { return ox + x * cell; }
  function py(y) { return oy + y * cell; }

  function updateInfo() {
    const meta = HA.Board.GAMES.find(g => g.id === type);
    const turn = HA.Board.sideName(st.turn, type);
    $('#board-info').innerHTML =
      `<b>${meta.name}</b><br>${meta.desc}<br>Lượt: <b>${turn}</b>${st.check ? ' · <span style="color:#ff7a8a">CHIẾU</span>' : ''}<br>` +
      (st.status === 'playing' ? 'Chọn quân rồi chọn ô đích.' :
        (st.winner ? 'Thắng: <b>' + HA.Board.sideName(st.winner, type) + '</b>' : 'Hòa'));
    $('#board-status').textContent = st.status === 'playing'
      ? (thinking ? 'Máy đang suy nghĩ…' : 'Lượt ' + turn)
      : (st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA');
  }

  function addLog(text) {
    moveLog.push(text);
    if (moveLog.length > 80) moveLog.shift();
    $('#board-moves').innerHTML = moveLog.map((t, i) => `<div>${i + 1}. ${t}</div>`).join('');
    const box = $('#board-moves'); box.scrollTop = box.scrollHeight;
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = 40 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0.35 + Math.random() * 0.35, max: 0.7, size: 1.5 + Math.random() * 3, color });
    }
    rings.push({ x, y, r: 6, life: 0.35, max: 0.35, color });
  }
  function label(text, x, y, color) { labels.push({ text, x, y, life: 1.1, max: 1.1, color }); }

  function doMove(mv, remote) {
    if (!st || st.status !== 'playing') return;
    const info = HA.Board.applyMove(st, mv);
    if (!info) return;
    selected = null; legal = []; hints = [];
    const tx = px(info.x), ty = py(info.y);
    const col = info.side === 'b' ? '#ff6b8a' : info.side === 'w' ? '#f4f8ff' : '#ffd75e';

    if (info.captured) burst(tx, ty, col, 22);
    if (info.special === 'flip') {
      for (const f of info.flips) flips.push({ x: f.x, y: f.y, t: 0 });
      burst(tx, ty, '#ffe9a8', 12);
      label('LẬT ' + info.flips.length, tx, ty - 18, '#ffe9a8');
    }
    if (info.special === 'promo') {
      rings.push({ x: tx, y: ty, r: 12, life: 0.6, max: 0.6, color: '#ffd75e' });
      label('PHONG QUÂN', tx, ty - 20, '#ffd75e');
      burst(tx, ty, '#ffd75e', 26);
    }
    if (info.special === 'castle') {
      const dir = info.castle === 'K' ? 1 : -1;
      for (let i = 0; i < 8; i++) rings.push({ x: tx + dir * i * cell * 0.12, y: ty, r: 4 + i, life: 0.4, max: 0.4, color: '#9fd8ff' });
      label('NHẬP THÀNH', tx, ty - 20, '#9fd8ff');
      // trượt quân: vua sang góc, xe sang gốc
      const base = info.side === 'b' ? 0 : 7;
      const kFrom = info.castle === 'K' ? 4 : 4;
      const kTo = info.castle === 'K' ? 6 : 2;
      const rFrom = info.castle === 'K' ? 7 : 0;
      const rTo = info.castle === 'K' ? 5 : 3;
      slides.push({ t: 0, dur: 0.34, from: { x: kFrom, y: base }, to: { x: kTo, y: base }, kind: 'k', side: info.side });
      slides.push({ t: 0, dur: 0.34, from: { x: rFrom, y: base }, to: { x: rTo, y: base }, kind: 'r', side: info.side });
    }
    if (info.special === 'promo') {
      slides.push({ t: 0, dur: 0.4, from: { x: info.x, y: info.y }, to: { x: info.x, y: info.y }, kind: 'promo', side: info.side });
    }
    if (info.special === 'flying') { label('PHI TƯỚNG', tx, ty - 20, '#ff6b8a'); burst(tx, ty, '#ff6b8a', 24); }
    if (info.special === 'enpassant') label('ĂN QUA ĐƯỜNG', tx, ty - 20, '#9fd8ff');
    if (st.check) label('CHIẾU!', tx, ty - 30, '#ff4d6d');
    if (info.checkmate) {
      label('HẾT NƯỚC · THUA', tx, ty - 34, '#ff4d6d');
      for (let i = 0; i < 5; i++) burst(tx + (Math.random() - .5) * 120, ty + (Math.random() - .5) * 120, '#ffd75e', 16);
    }
    if (st.status === 'done') {
      label(st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA', px((st.w - 1) / 2), py((st.h - 1) / 2), '#ffd75e');
      banner = { text: st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA', t: 0, color: st.winner ? '#ffd75e' : '#cfe3ff' };
      for (let i = 0; i < 10; i++) burst(Math.random() * (ox * 2 + cell * (st.w - 1)), Math.random() * (oy * 2 + cell * (st.h - 1)), '#ffd75e', 14);
    }
    HA.Audio && HA.Audio.sfx(info.captured ? 'heavy' : 'ui');
    addLog((info.side === 'b' ? 'Đen' : info.side === 'w' ? 'Trắng' : 'Đỏ') + ' ' +
      HA.Board.label(st, info.x, info.y) + ' → ' + (info.captured ? 'ăn quân' : 'đi'));
    updateInfo();

    if (!remote && mode === 'online' && online && online.send) online.send(info);
    const aiSide = ({ xiangqi: 'b', chess: 'b', othello: 'w' })[type];
    if (!remote && mode === 'ai' && st.status === 'playing' && st.turn === aiSide) {
      // AI đi sau một nhịp ngắn
      thinking = true; updateInfo();
      setTimeout(() => {
        if (!active() || st.status !== 'playing') { thinking = false; return; }
        const mv = HA.Board.aiMove(st, 'normal');
        thinking = false;
        if (mv) doMove(mv, false); else updateInfo();
      }, 380);
    }
  }

  function cellAt(e) {
    const r = canvas.getBoundingClientRect();
    const x = Math.round((e.clientX - r.left - ox) / cell);
    const y = Math.round((e.clientY - r.top - oy) / cell);
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return null;
    return { x, y };
  }

  function onClick(e) {
    if (!st || st.status !== 'playing' || thinking) return;
    if (mode === 'online' && online && online.canMove && !online.canMove()) return;
    const c = cellAt(e); if (!c) return;
    if (st.game === 'othello') {
      const mv = HA.Board.legalMoves(st, c.x, c.y)[0];
      if (mv) doMove({ x: c.x, y: c.y, x2: c.x, y2: c.y }, false);
      return;
    }
    const p = st.board[c.y][c.x];
    if (selected) {
      const mv = legal.find(m => m.x === c.x && m.y === c.y);
      if (mv) { doMove({ x: selected.x, y: selected.y, x2: c.x, y2: c.y, promoTo: 'q' }, false); return; }
    }
    if (p && p.s === st.turn) { selected = c; legal = HA.Board.legalMoves(st, c.x, c.y); }
    else { selected = null; legal = []; }
    HA.Audio && HA.Audio.sfx('ui');
  }

  function hint() {
    if (!st || st.status !== 'playing') return;
    const mv = HA.Board.aiMove(st, 'normal');
    if (!mv) return;
    hints = [{ x: mv.x, y: mv.y }, { x: mv.x2, y: mv.y2 }];
    setTimeout(() => { hints = []; }, 1800);
    updateInfo();
  }

  function drawBoard() {
    const w = canvas.clientWidth, h = w * st.h / st.w;
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c1521'); bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // ô
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      if (st.game === 'chess' && (x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(150,180,220,.10)';
        ctx.fillRect(px(x) - cell / 2, py(y) - cell / 2, cell, cell);
      }
    }
    // đường
    ctx.strokeStyle = 'rgba(150,190,235,.26)'; ctx.lineWidth = 1;
    for (let x = 0; x < st.w; x++) {
      ctx.beginPath(); ctx.moveTo(px(x), py(0)); ctx.lineTo(px(x), py(st.h - 1)); ctx.stroke();
    }
    for (let y = 0; y < st.h; y++) {
      const from = st.game === 'xiangqi' && y === 4 ? 0 : 0;
      const to = st.game === 'xiangqi' && y === 5 ? st.w - 1 : st.w - 1;
      ctx.beginPath(); ctx.moveTo(px(from), py(y)); ctx.lineTo(px(to), py(y)); ctx.stroke();
    }
    if (st.game === 'xiangqi') {
      ctx.strokeStyle = 'rgba(255,180,100,.28)';
      ctx.strokeRect(px(3) - cell / 2, py(0) - cell / 2, cell * 2, cell * 2);
      ctx.strokeRect(px(3) - cell / 2, py(7) - cell / 2, cell * 2, cell * 2);
      ctx.beginPath();
      ctx.moveTo(px(3), py(0)); ctx.lineTo(px(5), py(2));
      ctx.moveTo(px(5), py(0)); ctx.lineTo(px(3), py(2));
      ctx.moveTo(px(3), py(7)); ctx.lineTo(px(5), py(9));
      ctx.moveTo(px(5), py(7)); ctx.lineTo(px(3), py(9));
      ctx.stroke();
      ctx.font = `600 ${Math.round(cell * .42)}px sans-serif`;
      ctx.fillStyle = 'rgba(255,200,140,.20)'; ctx.textAlign = 'center';
      ctx.fillText('SÔNG', px(4), py(4.5) + cell * .16);
    }
    // nước đi trước
    if (st.lastMove) {
      ctx.fillStyle = 'rgba(255,215,94,.12)';
      for (const q of [[st.lastMove.x1, st.lastMove.y1], [st.lastMove.x2, st.lastMove.y2]]) {
        ctx.beginPath(); ctx.arc(px(q[0]), py(q[1]), cell * .42, 0, 6.283); ctx.fill();
      }
    }
    // gợi ý
    for (const q of hints) {
      ctx.strokeStyle = '#7dffc4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(q.x), py(q.y), cell * .46, 0, 6.283); ctx.stroke();
    }
    // chọn + nước hợp lệ
    if (selected) {
      ctx.strokeStyle = '#35d6ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(selected.x), py(selected.y), cell * .47, 0, 6.283); ctx.stroke();
      for (const m of legal) {
        ctx.fillStyle = m.cap ? 'rgba(255,90,110,.55)' : 'rgba(53,214,255,.45)';
        ctx.beginPath(); ctx.arc(px(m.x), py(m.y), cell * (m.cap ? .38 : .16), 0, 6.283); ctx.fill();
      }
    }

    // quân cờ
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const hidden = new Set();
    for (const sl of slides) {
      hidden.add(sl.from.x + ':' + sl.from.y);
      if (sl.kind !== 'promo') hidden.add(sl.to.x + ':' + sl.to.y);
    }
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const p = st.board[y][x]; if (!p) continue;
      if (hidden.has(x + ':' + y)) continue;
      const fx = flips.find(f => f.x === x && f.y === y);
      const rot = fx ? Math.min(1, fx.t / .28) * Math.PI : 0;
      ctx.save(); ctx.translate(px(x), py(y)); ctx.rotate(rot);
      const r = cell * .38;
      const red = p.s === 'r' || p.s === 'b' && type === 'xiangqi' ? p.s === 'r' : p.s === 'b';
      const dark = type === 'chess' ? p.s === 'b' : p.s === 'b';
      let c1, c2, txt;
      if (st.game === 'othello') {
        c1 = dark ? '#202936' : '#ecf3ff'; c2 = dark ? '#0a1018' : '#a9bad0';
        txt = '';
      } else if (st.game === 'chess') {
        c1 = dark ? '#2a3446' : '#eef4ff'; c2 = dark ? '#0d1420' : '#a8bdd6';
        txt = ({ k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' })[p.t] || p.t.toUpperCase();
      } else {
        c1 = p.s === 'r' ? '#c9394e' : '#263344'; c2 = p.s === 'r' ? '#5c0e18' : '#080d16';
        txt = ({ k: '帥', a: '士', e: '象', h: '馬', r: '車', c: '炮', p: '兵' })[p.t] || p.t;
        if (p.s === 'b') txt = ({ k: '将', a: '仕', e: '相', h: '傌', r: '俥', c: '砲', p: '卒' })[p.t] || txt;
      }
      const g = ctx.createRadialGradient(-r * .3, -r * .35, 2, 0, 0, r);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = st.game === 'othello' ? 'rgba(120,180,255,.5)' : (dark ? '#7fa8d8' : '#ff8fa0');
      ctx.lineWidth = 1.6; ctx.stroke();
      if (txt) {
        ctx.fillStyle = st.game === 'xiangqi' ? '#ffe9d0' : dark ? '#e6efff' : '#26303f';
        ctx.font = `700 ${Math.round(cell * .46)}px "Segoe UI Symbol",sans-serif`;
        ctx.fillText(txt, 0, 1);
      }
      ctx.restore();
    }
    // quân đang trượt (nhập thành) / phong quân
    for (const sl of slides) {
      const k = Math.min(1, sl.t / sl.dur);
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const fx2 = sl.from.x + (sl.to.x - sl.from.x) * e;
      const fy2 = sl.from.y + (sl.to.y - sl.from.y) * e;
      const scale = sl.kind === 'promo' ? 0.4 + e * 0.9 : 1;
      drawPiece(sl.kind === 'promo' ? 'q' : sl.kind, sl.side, fx2, fy2, scale);
    }
  }

  function drawPiece(kind, side, x, y, scale) {
    const r = cell * .38 * (scale || 1);
    const st2 = st;
    const dark = st2.game === 'chess' ? side === 'b' : side === 'b';
    let c1, c2, txt;
    if (st2.game === 'othello') { c1 = dark ? '#202936' : '#ecf3ff'; c2 = dark ? '#0a1018' : '#a9bad0'; txt = ''; }
    else if (st2.game === 'chess') {
      c1 = dark ? '#2a3446' : '#eef4ff'; c2 = dark ? '#0d1420' : '#a8bdd6';
      txt = ({ k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' })[kind] || kind.toUpperCase();
    } else {
      c1 = side === 'r' ? '#c9394e' : '#263344'; c2 = side === 'r' ? '#5c0e18' : '#080d16';
      txt = ({ k: '帥', a: '士', e: '象', h: '馬', r: '車', c: '炮', p: '兵' })[kind] || kind;
      if (side === 'b') txt = ({ k: '将', a: '仕', e: '相', h: '傌', r: '俥', c: '砲', p: '卒' })[kind] || txt;
    }
    ctx.save();
    ctx.translate(px(x), py(y));
    ctx.scale(scale || 1, scale || 1);
    const g = ctx.createRadialGradient(-r * .3, -r * .35, 2, 0, 0, r);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = st2.game === 'othello' ? 'rgba(120,180,255,.5)' : (dark ? '#7fa8d8' : '#ff8fa0');
    ctx.lineWidth = 1.6; ctx.stroke();
    if (txt) {
      ctx.fillStyle = st2.game === 'xiangqi' ? '#ffe9d0' : dark ? '#e6efff' : '#26303f';
      ctx.font = `700 ${Math.round(cell * .46)}px "Segoe UI Symbol",sans-serif`;
      ctx.fillText(txt, 0, 1);
    }
    ctx.restore();
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const r of rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.max);
      ctx.strokeStyle = r.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const l of labels) {
      ctx.globalAlpha = Math.min(1, l.life / .4);
      ctx.fillStyle = l.color;
      ctx.font = `800 ${Math.round(cell * .5)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(l.text, l.x, l.y);
    }
    ctx.globalAlpha = 1;
    if (banner) {
      const k = Math.min(1, banner.t / .3);
      ctx.save();
      ctx.globalAlpha = banner.t > 2.2 ? Math.max(0, (2.6 - banner.t) / .4) : 1;
      ctx.fillStyle = 'rgba(4,8,14,.72)';
      ctx.fillRect(0, canvas.clientHeight * .32, canvas.clientWidth, canvas.clientHeight * .2);
      ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(cell * .95)}px sans-serif`;
      ctx.fillStyle = banner.color;
      ctx.fillText(banner.text, canvas.clientWidth / 2, canvas.clientHeight * .42);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  function loop(ts) {
    if (!active()) { raf = 0; return; }
    if (!canvas || !st) { raf = requestAnimationFrame(loop); return; }
    const dt = Math.min(.05, (ts - last) / 1000); last = ts;
    setupCanvas();
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life -= dt; r.r += dt * 150;
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = labels.length - 1; i >= 0; i--) {
      const l = labels[i]; l.life -= dt; l.y -= dt * 22;
      if (l.life <= 0) labels.splice(i, 1);
    }
    for (let i = flips.length - 1; i >= 0; i--) {
      flips[i].t += dt; if (flips[i].t > .3) flips.splice(i, 1);
    }
    for (let i = slides.length - 1; i >= 0; i--) {
      slides[i].t += dt; if (slides[i].t > slides[i].dur) slides.splice(i, 1);
    }
    if (banner) { banner.t += dt; if (banner.t > 2.6) banner = null; }
    drawBoard(); drawEffects();
    raf = requestAnimationFrame(loop);
  }

  function setMode(m) {
    mode = m;
    if (m !== 'online' && online && online.leave) online.leave();
    open();
  }

  function bindOnce() {
    canvas = $('#board-canvas');
    if (!canvas) return;
    canvas.addEventListener('pointerdown', onClick);
    $('#board-games').addEventListener('click', e => {
      const b = e.target.closest('[data-bg]'); if (!b) return;
      type = b.dataset.bg; open();
    });
    $('#board-mode-seg').addEventListener('click', e => {
      const b = e.target.closest('[data-bmode]'); if (!b) return;
      setMode(b.dataset.bmode);
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'board-undo') {
        if (HA.Board.undo(st)) { selected = null; legal = []; hints = []; updateInfo(); }
      } else if (a === 'board-hint') hint();
      else if (a === 'board-new') newGame();
      else if (a === 'board-create' && online) online.create();
      else if (a === 'board-join' && online) online.join($('#board-code').value.trim().toUpperCase());
    });
  }

  HA.BoardUI = {
    open, close, newGame, setMode,
    get state() { return st; },
    get type() { return type; },
    get mode() { return mode; },
    applyRemote(info) { if (info && info.move) doMove(info.move, true); },
    setOnline(api) { online = api; },
    get online() { return online; },
    loadOnline(next, info) {
      if (!next) return;
      type = next.game || type;
      st = next;
      selected = null; legal = []; hints = []; thinking = false;
      setupCanvas(); updateInfo();
      if (info && info.captured) { burst(px(info.x), py(info.y), '#ff7a8a', 20); label('ĂN QUÂN', px(info.x), py(info.y) - 18, '#ffd75e'); }
      if (info && info.special === 'flip') for (const f of info.flips || []) flips.push({ x: f.x, y: f.y, t: 0 });
      if (info && info.special === 'promo') label('PHONG QUÂN', px(info.x), py(info.y) - 20, '#ffd75e');
      if (info && info.special === 'castle') label('NHẬP THÀNH', px(info.x), py(info.y) - 20, '#9fd8ff');
      if (st.status !== 'playing') label(st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA', px((st.w - 1) / 2), py((st.h - 1) / 2), '#ffd75e');
    },
    setOnlineStatus(text) { const el = $('#board-online-status'); if (el) el.textContent = text; }
  };
  window.addEventListener('load', bindOnce);
})();
