/* Hustle Arena — board-ui.js
 * UI cho Cờ tướng / Cờ vua / Cờ lật: 2D canvas + 3D WebGL, hiệu ứng, AI, online.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  let type = 'xiangqi', mode = 'ai', view = '2d', diff = 'normal';
  let st = null, selected = null, legal = [], hints = [], thinking = false;
  let canvas = null, ctx = null, dpr = 1, cell = 40, ox = 0, oy = 0, W2 = 0, H2 = 0;
  let raf = 0, last = 0;
  let particles = [], rings = [], labels = [], flips = [], slides = [], banner = null;
  let moveLog = [];
  let online = null, three = null, threeReady = false, threeFailed = false;
  let fxLevel = 2;
  try { const v = localStorage.getItem('ha_board_fx'); if (v != null) fxLevel = Math.max(0, Math.min(3, +v)); } catch (e) {}
  const GLYPH = {
    r: { k: '帥', a: '士', e: '象', h: '馬', r: '車', c: '炮', p: '兵' },
    b: { k: '将', a: '仕', e: '相', h: '傌', r: '俥', c: '砲', p: '卒' }
  };

  function screen() { return $('#scr-board'); }
  function active() { return screen() && screen().classList.contains('active'); }
  function stage() { return $('.board-stage'); }

  // ---------- mở / đóng ----------
  function open(game) {
    if (game) type = game;
    syncModeUi();
    renderGameChips();
    if (mode === 'online' && online && online.state) {
      st = online.state; type = st.game || type;
      selected = null; legal = []; hints = [];
      setupCanvas(); updateInfo();
      if (threeReady) three.reset(st);
    } else {
      newGame();
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  function close() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function syncModeUi() {
    $('#board-mode-pill').textContent = mode === 'ai' ? 'Chơi với máy · ' + diffName() : mode === 'local' ? 'Hai người cùng máy' : 'Online 1v1';
    $$('#board-mode-seg button').forEach(b => b.classList.toggle('on', b.dataset.bmode === mode));
    $$('#board-diff-seg button').forEach(b => b.classList.toggle('on', b.dataset.bdiff === diff));
    $$('#board-view-seg button').forEach(b => b.classList.toggle('on', b.dataset.view === view));
    const on = $('#board-online');
    if (on) on.classList.toggle('show', mode === 'online');
    const opt = $('#board-opt');
    if (opt) opt.classList.toggle('show', mode === 'ai');
    const oa = $('#board-online-actions');
    if (oa) oa.classList.toggle('show', mode === 'online');
  }
  function diffName() { return diff === 'easy' ? 'Dễ' : diff === 'hard' ? 'Khó' : 'Thường'; }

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
    particles = []; rings = []; labels = []; flips = []; slides = []; banner = null;
    $('#board-moves').innerHTML = '';
    if (threeReady) three.reset(st);
    setupCanvas();
    updateInfo();
    if (mode === 'online' && online) { /* server state sẽ thay thế */ }
  }

  // ---------- canvas ----------
  function setupCanvas() {
    canvas = canvas || $('#board-canvas');
    if (!canvas || !st) return;
    const stg = stage();
    const vw = Math.max(240, window.innerWidth - 32);
    const maxW = Math.min(stg ? (stg.clientWidth || vw) : vw, vw);
    const maxH = Math.max(260, window.innerHeight - 190);
    const w = Math.max(240, Math.min(maxW, maxH * st.w / st.h));
    const h = w * st.h / st.w;
    W2 = w; H2 = h;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const c3 = $('#board-3d');
    if (c3) { c3.style.width = w + 'px'; c3.style.height = h + 'px'; }
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = Math.min(w / (st.w + 0.6), h / (st.h + 0.6));
    ox = (w - cell * (st.w - 1)) / 2;
    oy = (h - cell * (st.h - 1)) / 2;
  }

  function px(x) { return ox + x * cell; }
  function py(y) { return oy + y * cell; }

  function ensure3d() {
    if (threeReady || threeFailed) return threeReady;
    three = HA.Board3D;
    const cv = $('#board-3d');
    if (!three || !cv) { threeFailed = true; return false; }
    if (!three.init(cv)) {
      threeFailed = true;
      const n = $('#board3d-note');
      if (n) n.textContent = 'Thiết bị không hỗ trợ WebGL — dùng bàn 2D.';
      view = '2d'; syncModeUi();
      return false;
    }
    threeReady = true;
    three.setCellHandler(handleCell);
    three.setFx(fxLevel);
    three.reset(st);
    return true;
  }

  // ---------- info ----------
  function updateInfo() {
    if (!st) return;
    const meta = HA.Board.GAMES.find(g => g.id === type);
    const turn = HA.Board.sideName(st.turn, type);
    const who = mode === 'online' && online && online.mySide ? (online.mySide === st.turn ? ' (bạn)' : ' (đối thủ)') : '';
    $('#board-info').innerHTML =
      `<b>${meta.name}</b><span class="bi-desc">${meta.desc}</span>
       <div class="bi-row"><span>Lượt</span><b>${turn}${who}</b></div>
       ${st.check ? '<div class="bi-check">CHIẾU!</div>' : ''}
       <div class="bi-row"><span>Nước</span><b>${st.hist.length}</b></div>
       <div class="bi-row"><span>Trạng thái</span><b>${st.status === 'playing' ? 'Đang chơi' : st.winner ? HA.Board.sideName(st.winner, type) + ' thắng' : 'Hoà'}</b></div>`;
    $('#board-status').textContent = st.status === 'playing'
      ? (thinking ? 'Máy đang suy nghĩ…' : 'Lượt ' + turn)
      : (st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA');
  }

  function addLog(text) {
    moveLog.push(text);
    if (moveLog.length > 120) moveLog.shift();
    renderLog();
  }
  function renderLog() {
    const box = $('#board-moves');
    if (!box) return;
    box.innerHTML = moveLog.map((t, i) => `<div><i>${i + 1}</i>${t}</div>`).join('');
    box.scrollTop = box.scrollHeight;
  }
  function setLog(list) {
    moveLog = list.slice();
    renderLog();
  }

  // ---------- hiệu ứng ----------
  function burst(x, y, color, n) {
    if (!fxLevel) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = 40 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0.35 + Math.random() * 0.35, max: 0.7, size: 1.5 + Math.random() * 3, color });
    }
    fxPush(rings, { x, y, r: 6, life: 0.35, max: 0.35, color });
  }
  function label(text, x, y, color) { if (fxLevel) labels.push({ text, x, y, life: 1.1, max: 1.1, color }); }
  function fxPush(arr, v) { if (fxLevel) arr.push(v); }

  // ---------- nước đi ----------
  function doMove(mv, remote) {
    if (!st || st.status !== 'playing') return;
    const info = HA.Board.applyMove(st, mv);
    if (!info) return;
    selected = null; legal = []; hints = [];
    const tx = px(info.x), ty = py(info.y);
    const col = info.side === 'b' ? '#ff6b8a' : info.side === 'w' ? '#f4f8ff' : '#ffd75e';
    if (info.captured) burst(tx, ty, col, 22);
    if (info.special === 'flip') {
      for (const f of info.flips) fxPush(flips, { x: f.x, y: f.y, t: 0 });
      burst(tx, ty, '#ffe9a8', 12);
      label('LẬT ' + info.flips.length, tx, ty - 18, '#ffe9a8');
    }
    if (info.special === 'promo') {
      fxPush(rings, { x: tx, y: ty, r: 12, life: 0.6, max: 0.6, color: '#ffd75e' });
      label('PHONG QUÂN', tx, ty - 20, '#ffd75e');
      burst(tx, ty, '#ffd75e', 26);
      fxPush(slides, { t: 0, dur: 0.4, from: { x: info.x, y: info.y }, to: { x: info.x, y: info.y }, kind: 'promo', side: info.side });
    }
    if (info.special === 'castle') {
      const dir = info.castle === 'K' ? 1 : -1;
      for (let i = 0; i < 8; i++) fxPush(rings, { x: tx + dir * i * cell * 0.12, y: ty, r: 4 + i, life: 0.4, max: 0.4, color: '#9fd8ff' });
      label('NHẬP THÀNH', tx, ty - 20, '#9fd8ff');
      const base = info.side === 'b' ? 0 : 7;
      const kFrom = 4, kTo = info.castle === 'K' ? 6 : 2;
      const rFrom = info.castle === 'K' ? 7 : 0, rTo = info.castle === 'K' ? 5 : 3;
      fxPush(slides, { t: 0, dur: 0.34, from: { x: kFrom, y: base }, to: { x: kTo, y: base }, kind: 'k', side: info.side });
      fxPush(slides, { t: 0, dur: 0.34, from: { x: rFrom, y: base }, to: { x: rTo, y: base }, kind: 'r', side: info.side });
    }
    if (info.special === 'flying') { label('PHI TƯỚNG', tx, ty - 20, '#ff6b8a'); burst(tx, ty, '#ff6b8a', 24); }
    if (info.special === 'enpassant') label('ĂN QUA ĐƯỜNG', tx, ty - 20, '#9fd8ff');
    if (st.check) label('CHIẾU!', tx, ty - 30, '#ff4d6d');
    if (info.checkmate) {
      label('HẾT NƯỚC · THUA', tx, ty - 34, '#ff4d6d');
      for (let i = 0; i < 5; i++) burst(tx + (Math.random() - .5) * 120, ty + (Math.random() - .5) * 120, '#ffd75e', 16);
    }
    if (st.status === 'done' || st.status === 'win' || st.status === 'draw') {
      const txt = st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA';
      label(txt, px((st.w - 1) / 2), py((st.h - 1) / 2), '#ffd75e');
      banner = { text: txt, t: 0, color: st.winner ? '#ffd75e' : '#cfe3ff' };
      for (let i = 0; i < 10; i++) burst(Math.random() * W2, Math.random() * H2, '#ffd75e', 14);
    }
    HA.Audio && HA.Audio.sfx(info.captured ? 'heavy' : 'ui');
    addLog((info.side === 'b' ? 'Đen' : info.side === 'w' ? 'Trắng' : 'Đỏ') + ' ' +
      HA.Board.label(st, info.x, info.y) + ' → ' + (info.captured ? 'ăn quân' : 'đi'));
    if (threeReady) three.setState(st, info);
    updateInfo();

    if (!remote && mode === 'online' && online && online.send) online.send(info);
    const aiSide = ({ xiangqi: 'b', chess: 'b', othello: 'w' })[type];
    if (!remote && mode === 'ai' && st.status === 'playing' && st.turn === aiSide) {
      thinking = true; updateInfo();
      setTimeout(() => {
        if (!active() || !st || st.status !== 'playing' || mode !== 'ai') { thinking = false; return; }
        const mv2 = HA.Board.aiMove(st, diff);
        thinking = false;
        if (mv2) doMove(mv2, false); else updateInfo();
      }, 240);
    }
  }

  function handleCell(c) {
    if (!st || st.status !== 'playing' || thinking) return;
    if (mode === 'online' && online && online.canMove && !online.canMove()) return;
    if (st.game === 'othello') {
      const mv = HA.Board.legalMoves(st, c.x, c.y)[0];
      if (mv) doMove({ x: c.x, y: c.y, x2: c.x, y2: c.y }, false);
      return;
    }
    const p = st.board[c.y][c.x];
    if (selected) {
      const mv = legal.find(m => m.x === c.x && m.y === c.y);
      if (mv) {
        const promo = st.game === 'chess' && mv.promo ? pickPromo() : 'q';
        doMove({ x: selected.x, y: selected.y, x2: c.x, y2: c.y, promoTo: promo }, false);
        return;
      }
    }
    if (p && p.s === st.turn) { selected = c; legal = HA.Board.legalMoves(st, c.x, c.y); }
    else { selected = null; legal = []; }
    HA.Audio && HA.Audio.sfx('ui');
  }
  function pickPromo() {
    const v = prompt('Phong cấp: q = Hậu, r = Xe, b = Tượng, n = Mã', 'q');
    return ['q', 'r', 'b', 'n'].includes(v) ? v : 'q';
  }

  function cellAt(e) {
    if (view === '3d' && threeReady) return three.pick(e.clientX, e.clientY);
    const r = canvas.getBoundingClientRect();
    const x = Math.round((e.clientX - r.left - ox) / cell);
    const y = Math.round((e.clientY - r.top - oy) / cell);
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return null;
    return { x, y };
  }
  function onClick(e) { const c = cellAt(e); if (c) handleCell(c); }

  function hint() {
    if (!st || st.status !== 'playing') return;
    const mv = HA.Board.aiMove(st, 'normal');
    if (!mv) return;
    hints = [{ x: mv.x, y: mv.y }, { x: mv.x2, y: mv.y2 }];
    setTimeout(() => { hints = []; }, 1800);
    updateInfo();
  }

  // ---------- vẽ 2D ----------
  function drawBoard() {
    ctx.clearRect(0, 0, W2, H2);
    const bg = ctx.createLinearGradient(0, 0, 0, H2);
    bg.addColorStop(0, '#0c1521'); bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W2, H2);

    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      if (st.game === 'chess' && (x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(150,180,220,.10)';
        ctx.fillRect(px(x) - cell / 2, py(y) - cell / 2, cell, cell);
      }
    }
    ctx.strokeStyle = 'rgba(150,190,235,.26)'; ctx.lineWidth = 1;
    for (let x = 0; x < st.w; x++) {
      if (st.game === 'xiangqi') {
        ctx.beginPath(); ctx.moveTo(px(x), py(0)); ctx.lineTo(px(x), py(4)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px(x), py(5)); ctx.lineTo(px(x), py(st.h - 1)); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(px(x), py(0)); ctx.lineTo(px(x), py(st.h - 1)); ctx.stroke();
      }
    }
    for (let y = 0; y < st.h; y++) {
      ctx.beginPath(); ctx.moveTo(px(0), py(y)); ctx.lineTo(px(st.w - 1), py(y)); ctx.stroke();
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
    if (st.lastMove) {
      ctx.fillStyle = 'rgba(255,215,94,.12)';
      for (const q of [[st.lastMove.x1, st.lastMove.y1], [st.lastMove.x2, st.lastMove.y2]]) {
        ctx.beginPath(); ctx.arc(px(q[0]), py(q[1]), cell * .42, 0, 6.283); ctx.fill();
      }
    }
    for (const q of hints) {
      ctx.strokeStyle = '#7dffc4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(q.x), py(q.y), cell * .46, 0, 6.283); ctx.stroke();
    }
    if (selected) {
      ctx.strokeStyle = '#35d6ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(selected.x), py(selected.y), cell * .47, 0, 6.283); ctx.stroke();
      for (const m of legal) {
        ctx.fillStyle = m.cap ? 'rgba(255,90,110,.55)' : 'rgba(53,214,255,.45)';
        ctx.beginPath(); ctx.arc(px(m.x), py(m.y), cell * (m.cap ? .38 : .16), 0, 6.283); ctx.fill();
      }
    }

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
      drawPiece(p.t, p.s, 0, 0, 1);
      ctx.restore();
    }
    for (const sl of slides) {
      const k = Math.min(1, sl.t / sl.dur);
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const fx2 = sl.from.x + (sl.to.x - sl.from.x) * e;
      const fy2 = sl.from.y + (sl.to.y - sl.from.y) * e;
      const scale = sl.kind === 'promo' ? 0.4 + e * 0.9 : 1;
      drawPiece(sl.kind === 'promo' ? 'q' : sl.kind, sl.side, px(fx2), py(fy2), scale);
    }
  }

  function drawPiece(kind, side, x, y, scale) {
    const r = cell * .38 * (scale || 1);
    const dark = side === 'b';
    let c1, c2, txt;
    if (st.game === 'othello') { c1 = dark ? '#202936' : '#ecf3ff'; c2 = dark ? '#0a1018' : '#a9bad0'; txt = ''; }
    else if (st.game === 'chess') {
      c1 = dark ? '#2a3446' : '#eef4ff'; c2 = dark ? '#0d1420' : '#a8bdd6';
      txt = ({ k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' })[kind] || kind.toUpperCase();
    } else {
      c1 = side === 'r' ? '#c9394e' : '#263344'; c2 = side === 'r' ? '#5c0e18' : '#080d16';
      txt = (GLYPH[side] || GLYPH.r)[kind] || kind;
    }
    ctx.save();
    ctx.translate(x, y);
    const g = ctx.createRadialGradient(-r * .3, -r * .35, 2, 0, 0, r);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = st.game === 'othello' ? 'rgba(120,180,255,.5)' : (dark ? '#7fa8d8' : '#ff8fa0');
    ctx.lineWidth = 1.6; ctx.stroke();
    if (txt) {
      ctx.fillStyle = st.game === 'xiangqi' ? '#ffe9d0' : dark ? '#e6efff' : '#26303f';
      ctx.font = `700 ${Math.round(cell * .46)}px "Segoe UI Symbol","Microsoft YaHei",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, 0, 1);
    }
    ctx.restore();
  }

  function drawEffects() {
    if (fxLevel) for (const p of particles) {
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
      ctx.save();
      ctx.globalAlpha = banner.t > 2.2 ? Math.max(0, (2.6 - banner.t) / .4) : 1;
      ctx.fillStyle = 'rgba(4,8,14,.72)';
      ctx.fillRect(0, H2 * .34, W2, H2 * .18);
      ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(cell * .85)}px sans-serif`;
      ctx.fillStyle = banner.color;
      ctx.fillText(banner.text, W2 / 2, H2 * .46);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // ---------- vẽ 3D overlay ----------
  function draw3dOverlay() {
    ctx.clearRect(0, 0, W2, H2);
    if (!st || !threeReady) return;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // ô đích hợp lệ
    if (selected) {
      for (const m of legal) {
        const [wx, wz] = three.cellPos(m.x, m.y);
        const p = three.project(wx, 0.09, wz);
        if (!p.ok) continue;
        ctx.fillStyle = m.cap ? 'rgba(255,90,110,.6)' : 'rgba(53,214,255,.5)';
        ctx.beginPath(); ctx.arc(p.x, p.y, cell * (m.cap ? .2 : .09), 0, 6.283); ctx.fill();
      }
      const [sx, sz] = three.cellPos(selected.x, selected.y);
      const sp = three.project(sx, 0.09, sz);
      if (sp.ok) {
        ctx.strokeStyle = '#35d6ff'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(sp.x, sp.y, cell * .42, cell * .3, 0, 0, 6.283); ctx.stroke();
      }
    }
    for (const q of hints) {
      const [wx, wz] = three.cellPos(q.x, q.y);
      const p = three.project(wx, 0.09, wz);
      if (!p.ok) continue;
      ctx.strokeStyle = '#7dffc4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, cell * .4, cell * .28, 0, 0, 6.283); ctx.stroke();
    }
    // nhãn Hán cho cờ tướng
    if (st.game === 'xiangqi') {
      ctx.font = `700 ${Math.max(11, Math.round(cell * .34))}px "Microsoft YaHei","SimSun","Noto Serif SC",serif`;
      for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
        const p = st.board[y][x];
        if (!p) continue;
        const [wx, wz] = three.cellPos(x, y);
        const h = three.heightOf(p.t, 'xiangqi') + 0.06;
        const pr = three.project(wx, h, wz);
        if (!pr.ok) continue;
        ctx.fillStyle = p.s === 'r' ? 'rgba(255,226,180,.96)' : 'rgba(214,232,255,.96)';
        ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 3;
        ctx.strokeText((GLYPH[p.s] || GLYPH.r)[p.t], pr.x, pr.y);
        ctx.fillText((GLYPH[p.s] || GLYPH.r)[p.t], pr.x, pr.y);
      }
    }
    // nhãn nổi (CHIẾU, ĂN QUÂN…)
    for (const l of labels) {
      ctx.globalAlpha = Math.min(1, l.life / .4);
      ctx.fillStyle = l.color;
      ctx.font = `800 ${Math.max(12, Math.round(cell * .42))}px sans-serif`;
      ctx.fillText(l.text, W2 / 2, H2 * .18 - (1 - l.life / l.max) * 20);
    }
    ctx.globalAlpha = 1;
    if (banner) {
      ctx.save();
      ctx.globalAlpha = banner.t > 2.2 ? Math.max(0, (2.6 - banner.t) / .4) : 1;
      ctx.fillStyle = 'rgba(4,8,14,.72)';
      ctx.fillRect(0, H2 * .34, W2, H2 * .18);
      ctx.font = `900 ${Math.round(cell * .85)}px sans-serif`;
      ctx.fillStyle = banner.color;
      ctx.fillText(banner.text, W2 / 2, H2 * .46);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // ---------- loop ----------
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
    for (let i = flips.length - 1; i >= 0; i--) { flips[i].t += dt; if (flips[i].t > .3) flips.splice(i, 1); }
    for (let i = slides.length - 1; i >= 0; i--) { slides[i].t += dt; if (slides[i].t > slides[i].dur) slides.splice(i, 1); }
    if (banner) { banner.t += dt; if (banner.t > 2.6) banner = null; }

    if (view === '3d' && ensure3d()) {
      three.frame(dt);
      draw3dOverlay();
    } else {
      drawBoard();
      drawEffects();
    }
    raf = requestAnimationFrame(loop);
  }

  // ---------- mode ----------
  function setMode(m) {
    mode = m;
    if (m !== 'online' && online && online.leave) online.leave();
    syncModeUi();
    if (m === 'online') { if (online) online.connect(); }
    newGame();
  }

  function setView(v) {
    if (v === '3d' && !ensure3d()) { view = '2d'; }
    else view = v;
    const stg = stage();
    if (stg) stg.classList.toggle('is3d', view === '3d');
    syncModeUi();
    if (view === '3d' && threeReady) three.reset(st);
    setupCanvas();
    const n = $('#board3d-note');
    if (n) n.textContent = view === '3d' ? '' : (threeFailed ? 'Thiết bị không hỗ trợ WebGL — dùng bàn 2D.' : '');
  }

  // ---------- bind ----------
  function bindOnce() {
    canvas = $('#board-canvas');
    if (!canvas) return;
    const stg = stage();
    if (stg) stg.addEventListener('pointerup', e => {
      if (view === '3d') return;                 // 3D tự bắt qua Board3D
      if (e.target.closest('.board-status')) return;
      onClick(e);
    });
    $('#board-games').addEventListener('click', e => {
      const b = e.target.closest('[data-bg]'); if (!b) return;
      type = b.dataset.bg; open();
    });
    $('#board-mode-seg').addEventListener('click', e => {
      const b = e.target.closest('[data-bmode]'); if (!b) return;
      setMode(b.dataset.bmode);
    });
    $('#board-diff-seg').addEventListener('click', e => {
      const b = e.target.closest('[data-bdiff]'); if (!b) return;
      diff = b.dataset.bdiff; syncModeUi();
    });
    $('#board-view-seg').addEventListener('click', e => {
      const b = e.target.closest('[data-view]'); if (!b) return;
      setView(b.dataset.view);
    });
    const fxSeg = $('#board-fx-seg');
    if (fxSeg) {
      $$('#board-fx-seg button').forEach(b => b.classList.toggle('on', +b.dataset.fx === fxLevel));
      fxSeg.addEventListener('click', e => {
        const b = e.target.closest('[data-fx]'); if (!b) return;
        fxLevel = +b.dataset.fx;
        try { localStorage.setItem('ha_board_fx', String(fxLevel)); } catch (err) {}
        $$('#board-fx-seg button').forEach(x => x.classList.toggle('on', x === b));
        if (threeReady) three.setFx(fxLevel);
      });
    }
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'board-undo') {
        if (mode === 'online') { if (online) online.undoReq(); return; }
        if (HA.Board.undo(st)) {
          selected = null; legal = []; hints = []; moveLog.pop(); renderLog();
          if (threeReady) three.reset(st);
          updateInfo();
        }
      } else if (a === 'board-hint') hint();
      else if (a === 'board-new') {
        if (mode === 'online') { if (online) online.rematch(); return; }
        newGame();
      }
      else if (a === 'board-create' && online) online.create($('#board-side-pick') ? $('#board-side-pick').value : '');
      else if (a === 'board-join' && online) online.join($('#board-code').value.trim().toUpperCase());
      else if (a === 'board-copy' && online) online.copyCode();
      else if (a === 'board-leave' && online) online.leave();
      else if (a === 'board-rematch' && online) online.rematch();
      else if (a === 'board-draw' && online) online.drawOffer();
      else if (a === 'board-resign' && online) online.resign();
    });
  }

  HA.BoardUI = {
    open, close, newGame, setMode, setView,
    get state() { return st; },
    get type() { return type; },
    get mode() { return mode; },
    get view() { return view; },
    applyRemote(info) { if (info && info.move) doMove(info.move, true); },
    setOnline(api) { online = api; },
    get online() { return online; },
    loadOnline(next, info, moves) {
      if (!next) return;
      type = next.game || type;
      st = next;
      selected = null; legal = []; hints = []; thinking = false;
      if (moves) setLog(moves.map(m => `${m.side === 'b' ? 'Đen' : m.side === 'w' ? 'Trắng' : 'Đỏ'} ${m.from[0]},${m.from[1]} → ${m.to[0]},${m.to[1]}${m.cap ? ' ăn quân' : ''}${m.special ? ' · ' + m.special : ''}`));
      setupCanvas();
      if (threeReady) { if (info) three.setState(st, info); else three.reset(st); }
      updateInfo();
      if (info) {
        if (info.captured) { burst(px(info.x), py(info.y), '#ff7a8a', 20); label('ĂN QUÂN', px(info.x), py(info.y) - 18, '#ffd75e'); }
        if (info.special === 'flip') for (const f of info.flips || []) fxPush(flips, { x: f.x, y: f.y, t: 0 });
        if (info.special === 'promo') label('PHONG QUÂN', px(info.x), py(info.y) - 20, '#ffd75e');
        if (info.special === 'castle') label('NHẬP THÀNH', px(info.x), py(info.y) - 20, '#9fd8ff');
      }
      if (st.status !== 'playing') {
        const txt = st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA';
        banner = { text: txt, t: 0, color: st.winner ? '#ffd75e' : '#cfe3ff' };
      }
    },
    setOnlineStatus(text) { const el = $('#board-online-status'); if (el) el.textContent = text; },
    setLog,
    cellToClient(x, y) {
      if (!canvas) return null;
      const r = canvas.getBoundingClientRect();
      return { x: r.left + px(x), y: r.top + py(y) };
    },
    get three() { return three; }
  };
  window.addEventListener('load', bindOnce);
})();
