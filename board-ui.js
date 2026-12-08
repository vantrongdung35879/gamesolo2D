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
  let particles = [], rings = [], labels = [], flips = [], slides = [], banner = null, glows = [];
  let moves = [], drops = [], beams = [], wave = null, flashT = 0, freeze = 0, endReason = '';
  let moveLog = [];
  let online = null, three = null, threeReady = false, threeFailed = false;
  let fxLevel = 2;
  let previewOpen = false, previewRaf = 0, previewKind = '', previewSide = '';
  const PREVIEW_PIECES = {
    xiangqi: [['k','Tướng'],['a','Sĩ'],['e','Tượng'],['h','Mã'],['r','Xe'],['c','Pháo'],['p','Tốt']],
    chess: [['k','Vua'],['q','Hậu'],['r','Xe'],['b','Tượng'],['n','Mã'],['p','Tốt']],
    othello: [['d','Quân']]
  };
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
    particles = []; rings = []; labels = []; flips = []; slides = []; banner = null; glows = [];
    moves = []; drops = []; beams = []; wave = null; flashT = 0; freeze = 0; endReason = '';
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
    // ?3d=0: tắt hoàn toàn renderer 3D, luôn dùng 2D (fallback an toàn)
    if (new URLSearchParams(location.search).get('3d') === '0') {
      threeFailed = true; view = '2d'; syncModeUi();
      const b3 = $('#board-view-seg [data-view="3d"]');
      if (b3) { b3.disabled = true; b3.title = '3D bị tắt bằng ?3d=0'; }
      const n0 = $('#board3d-note'); if (n0) n0.textContent = '3D đã tắt bằng ?3d=0';
      return false;
    }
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
    fxPush(glows, { x, y, color, t: 0, dur: 0.42, r: cell * (0.55 + n * 0.012) });
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = 40 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0.35 + Math.random() * 0.35, max: 0.7, size: 1.5 + Math.random() * 3, color });
    }
    fxPush(rings, { x, y, r: 6, life: 0.35, max: 0.35, color });
  }
  function label(text, x, y, color) { if (fxLevel) labels.push({ text, x, y, life: 1.1, max: 1.1, color }); }
  function fxPush(arr, v) { if (fxLevel) arr.push(v); }

  // ---------- hiệu ứng theo nước đi ----------
  // Tách riêng để cả nước local và nước nhận từ server dùng đúng một hệ hiệu ứng.
  function playFx(info) {
    if (!info) return;
    const tx = px(info.x), ty = py(info.y);
    const fx0 = px(info.fromX), fy0 = py(info.fromY);
    const col = info.side === 'b' ? '#ff6b8a' : info.side === 'w' ? '#f4f8ff' : '#ffd75e';
    const isCannon = info.piece === 'c';
    const isHorse = info.piece === 'h';

    // 1) di chuyển: trượt có easing; Mã / Pháo ăn quân / Phi tướng có cung nhảy + vệt
    if (info.special !== 'castle' && info.special !== 'promo' && info.special !== 'flip') {
      const jump = isHorse || info.special === 'flying' || (isCannon && !!info.captured);
      fxPush(moves, {
        t: 0, dur: jump ? 0.34 : 0.24,
        from: { x: info.fromX, y: info.fromY },
        to: { x: info.x, y: info.y },
        kind: info.piece, side: info.side,
        arc: jump ? cell * (isCannon ? 0.9 : isHorse ? 0.62 : 0.35) : 0,
        trail: jump
      });
    }

    // 2) ăn quân: burst + vòng + nhãn
    if (info.captured) {
      burst(tx, ty, col, 22);
      fxPush(rings, { x: tx, y: ty, r: cell * 0.10, life: 0.45, max: 0.45, color: col });
      if (info.special !== 'flying') label('ĂN QUÂN', tx, ty - cell * 0.46, col);
      // 3D: cutscene đối đầu ngắn, đếm bằng slides + cubic ease (bỏ qua bằng một chạm)
      if (view === '3d' && threeReady && fxLevel) {
        fxPush(slides, {
          t: 0, dur: 0.56, kind: 'clash3d',
          from: { x: info.x, y: info.y }, to: { x: info.x, y: info.y },
          attacker: { fromX: info.fromX, fromY: info.fromY, toX: info.x, toY: info.y, kind: info.piece, side: info.side },
          victim: { x: info.x, y: info.y, kind: info.captured.t, side: info.captured.s }
        });
      }
    }

    // 3) cờ lật: cả dãy lật như một làn sóng, stagger theo khoảng cách
    if (info.special === 'flip') {
      let maxD = 0;
      for (const f of info.flips) {
        const d = Math.max(Math.abs(f.x - info.x), Math.abs(f.y - info.y));
        maxD = Math.max(maxD, d);
        fxPush(flips, { x: f.x, y: f.y, t: 0, delay: 0.04 + d * 0.045, dur: 0.30 });
      }
      fxPush(drops, { x: info.x, y: info.y, t: 0, dur: 0.22, side: info.side });
      wave = { x: tx, y: ty, t: 0, dur: 0.55, r: cell * (0.45 + maxD * 0.5) };
      burst(tx, ty, '#ffe9a8', 12);
      label('LẬT ' + info.flips.length, tx, ty - cell * 0.46, '#ffe9a8');
    }

    // 4) phong cấp: hào quang + tia + scale-in
    if (info.special === 'promo') {
      fxPush(rings, { x: tx, y: ty, r: cell * 0.14, life: 0.7, max: 0.7, color: '#ffd75e' });
      fxPush(rings, { x: tx, y: ty, r: cell * 0.30, life: 0.55, max: 0.55, color: '#fff3c4' });
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        fxPush(beams, { x1: tx, y1: ty, x2: tx + Math.cos(a) * cell * 1.1, y2: ty + Math.sin(a) * cell * 1.1, life: 0.5, max: 0.5, color: '#ffd75e', wide: 2 });
      }
      label('PHONG QUÂN', tx, ty - cell * 0.52, '#ffd75e');
      burst(tx, ty, '#ffd75e', 26);
      fxPush(slides, { t: 0, dur: 0.4, from: { x: info.x, y: info.y }, to: { x: info.x, y: info.y }, kind: 'promo', side: info.side });
    }

    // 5) nhập thành: Vua + Xe trượt, xung vòng tại đích
    if (info.special === 'castle') {
      const dir = info.castle === 'K' ? 1 : -1;
      for (let i = 0; i < 8; i++) fxPush(rings, { x: tx + dir * i * cell * 0.12, y: ty, r: 4 + i, life: 0.4, max: 0.4, color: '#9fd8ff' });
      label('NHẬP THÀNH', tx, ty - cell * 0.5, '#9fd8ff');
      const base = info.side === 'b' ? 0 : 7;
      const kFrom = 4, kTo = info.castle === 'K' ? 6 : 2;
      const rFrom = info.castle === 'K' ? 7 : 0, rTo = info.castle === 'K' ? 5 : 3;
      fxPush(slides, { t: 0, dur: 0.34, from: { x: kFrom, y: base }, to: { x: kTo, y: base }, kind: 'k', side: info.side });
      fxPush(slides, { t: 0, dur: 0.34, from: { x: rFrom, y: base }, to: { x: rTo, y: base }, kind: 'r', side: info.side });
      fxPush(rings, { x: px(kTo), y: py(base), r: cell * 0.2, life: 0.5, max: 0.5, color: '#9fd8ff' });
    }

    // 6) đòn đặc biệt có chữ ký riêng
    if (info.special === 'flying') {
      fxPush(beams, { x1: fx0, y1: fy0, x2: tx, y2: ty, life: 0.42, max: 0.42, color: '#ff6b8a', wide: 5 });
      label('PHI TƯỚNG', tx, ty - cell * 0.52, '#ff6b8a');
      burst(tx, ty, '#ff6b8a', 24);
    }
    if (info.special === 'enpassant') {
      fxPush(beams, { x1: fx0, y1: fy0, x2: tx, y2: ty, life: 0.36, max: 0.36, color: '#9fd8ff', wide: 3 });
      fxPush(rings, { x: tx, y: ty, r: cell * 0.08, life: 0.4, max: 0.4, color: '#9fd8ff' });
      label('ĂN QUA ĐƯỜNG', tx, ty - cell * 0.52, '#9fd8ff');
    }

    if (st.check && !info.checkmate) label('CHIẾU!', tx, ty - cell * 0.62, '#ff4d6d');

    // 7) kết ván: hit-stop nhẹ + flash, không dùng ngôn ngữ combat HUD
    if (info.checkmate) {
      freeze = 0.16; flashT = 0.22;
      label('CHIẾU BÍ', tx, ty - cell * 0.62, '#ff4d6d');
      for (let i = 0; i < 4; i++) burst(tx + (Math.random() - .5) * cell * 2, ty + (Math.random() - .5) * cell * 2, '#ffd75e', 14);
    }
    if (st.status === 'done' || st.status === 'win' || st.status === 'draw') {
      const txt = st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA';
      const sub = info.checkmate ? 'CHIẾU BÍ' : info.stalemate ? 'HẾT NƯỚC · KHÔNG CÒN NƯỚC ĐI' : st.status === 'done' ? 'ĐẾM QUÂN' : 'HÒA';
      endReason = sub;
      banner = { text: txt, sub, t: 0, color: st.winner ? '#ffd75e' : '#cfe3ff' };
      freeze = Math.max(freeze, 0.12); flashT = Math.max(flashT, 0.16);
      for (let i = 0; i < 10; i++) burst(Math.random() * W2, Math.random() * H2, '#ffd75e', 14);
    }
  }

  // ---------- nước đi ----------
  function doMove(mv, remote) {
    if (!st || st.status !== 'playing') return;
    const info = HA.Board.applyMove(st, mv);
    if (!info) return;
    selected = null; legal = []; hints = [];
    playFx(info);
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
    if (view === '3d' && threeReady && three.clashActive) {
      three.setClash(-1, null);
      const ci = slides.findIndex(s => s.kind === 'clash3d');
      if (ci >= 0) slides.splice(ci, 1);
      return;                       // chạm để bỏ qua cutscene, không tiêu nước đi
    }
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
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawBoard() {
    ctx.clearRect(0, 0, W2, H2);
    const bg = ctx.createLinearGradient(0, 0, 0, H2);
    bg.addColorStop(0, '#0c1521'); bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W2, H2);

    const bx = px(0) - cell / 2, by = py(0) - cell / 2, bw = cell * st.w, bh = cell * st.h;

    // tấm bàn: gỗ sơn mài (tướng) / đá tối (vua) / felt (lật)
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.62)';
    ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    roundRect(ctx, bx - 7, by - 7, bw + 14, bh + 14, 14);
    const pg = ctx.createLinearGradient(0, by, 0, by + bh);
    if (st.game === 'xiangqi') { pg.addColorStop(0, '#3d2718'); pg.addColorStop(0.55, '#25160e'); pg.addColorStop(1, '#160c07'); }
    else if (st.game === 'chess') { pg.addColorStop(0, '#111b2a'); pg.addColorStop(1, '#060a11'); }
    else { pg.addColorStop(0, '#0f2c21'); pg.addColorStop(1, '#06140e'); }
    ctx.fillStyle = pg; ctx.fill();
    ctx.restore();

    ctx.strokeStyle = st.game === 'xiangqi' ? 'rgba(214,170,110,.48)' : st.game === 'chess' ? 'rgba(120,170,230,.32)' : 'rgba(110,200,160,.32)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, bx - 7, by - 7, bw + 14, bh + 14, 14); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.07)';
    roundRect(ctx, bx, by, bw, bh, 8); ctx.stroke();

    if (st.game === 'chess') {
      for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(178,206,240,.115)' : 'rgba(4,8,14,.34)';
        ctx.fillRect(px(x) - cell / 2, py(y) - cell / 2, cell, cell);
      }
    } else if (st.game === 'xiangqi') {
      ctx.save(); ctx.globalAlpha = 0.10; ctx.strokeStyle = '#c79a63'; ctx.lineWidth = 1;
      for (let i = 0; i < 14; i++) {
        const yy = by + (i + 0.5) * bh / 14;
        ctx.beginPath(); ctx.moveTo(bx, yy);
        for (let xx = 0; xx <= 8; xx++) ctx.lineTo(bx + xx * bw / 8, yy + Math.sin(i * 1.7 + xx) * 1.6);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(18,64,74,.38)';
      ctx.fillRect(bx, py(4.5) - cell * 0.5, bw, cell);
    } else {
      ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = '#8fe0bb';
      for (let i = 0; i < 120; i++) {
        const xx = bx + ((i * 73) % 100) / 100 * bw;
        const yy = by + ((i * 37) % 100) / 100 * bh;
        ctx.fillRect(xx, yy, 1.2, 1.2);
      }
      ctx.restore();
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
      // vòng mỏng thay vì đĩa mờ: không làm quân bị "lụt" thành vòng tối
      ctx.strokeStyle = 'rgba(255,215,94,.34)';
      ctx.lineWidth = 2;
      for (const q of [[st.lastMove.x1, st.lastMove.y1], [st.lastMove.x2, st.lastMove.y2]]) {
        ctx.beginPath(); ctx.arc(px(q[0]), py(q[1]), cell * .43, 0, 6.283); ctx.stroke();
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
    for (const mv of moves) hidden.add(mv.to.x + ':' + mv.to.y);
    for (const dr of drops) hidden.add(dr.x + ':' + dr.y);

    // quân đứng yên (kể cả quân đang lật: scaleY để đọc thành cú lật thật)
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const p = st.board[y][x]; if (!p) continue;
      if (hidden.has(x + ':' + y)) continue;
      const fl = flips.find(f => f.x === x && f.y === y);
      if (fl) {
        const prog = Math.max(0, Math.min(1, (fl.t - (fl.delay || 0)) / (fl.dur || .3)));
        const shown = prog < .5 ? (p.s === 'b' ? 'w' : 'b') : p.s;
        drawPiece(p.t, shown, px(x), py(y), 1, { sy: Math.max(.06, Math.abs(Math.cos(prog * Math.PI))) });
      } else {
        drawPiece(p.t, p.s, px(x), py(y), 1);
      }
    }

    // quân đang trượt / nhảy cung
    for (const mv of moves) {
      const k = Math.min(1, mv.t / mv.dur);
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const mx = px(mv.from.x + (mv.to.x - mv.from.x) * e);
      const my = py(mv.from.y + (mv.to.y - mv.from.y) * e) - Math.sin(k * Math.PI) * mv.arc;
      if (mv.trail && fxLevel) {
        for (let i = 1; i <= 3; i++) {
          const kk = Math.max(0, k - i * 0.07);
          const ee = kk < .5 ? 2 * kk * kk : 1 - Math.pow(-2 * kk + 2, 2) / 2;
          const gx = px(mv.from.x + (mv.to.x - mv.from.x) * ee);
          const gy = py(mv.from.y + (mv.to.y - mv.from.y) * ee) - Math.sin(kk * Math.PI) * mv.arc;
          drawPiece(mv.kind, mv.side, gx, gy, 1, { alpha: 0.14 * (4 - i), scale: 0.94 });
        }
      }
      drawPiece(mv.kind, mv.side, mx, my, 1 + Math.sin(k * Math.PI) * 0.07);
    }

    // Othello: đĩa vừa đặt rơi xuống ô
    for (const dr of drops) {
      const k = Math.min(1, dr.t / dr.dur);
      drawPiece('d', dr.side || 'b', px(dr.x), py(dr.y) - (1 - k) * cell * 0.7, 0.72 + k * 0.28, { alpha: Math.min(1, k * 1.8) });
    }

    // nhập thành / phong cấp: quân trượt theo cặp
    for (const sl of slides) {
      const k = Math.min(1, sl.t / sl.dur);
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const fx2 = sl.from.x + (sl.to.x - sl.from.x) * e;
      const fy2 = sl.from.y + (sl.to.y - sl.from.y) * e;
      const scale = sl.kind === 'promo' ? 0.4 + e * 0.9 : 1;
      drawPiece(sl.kind === 'promo' ? 'q' : sl.kind, sl.side, px(fx2), py(fy2), scale);
    }
  }

  function drawPiece(kind, side, x, y, scale, opts) {
    if (HA.BoardPieces2D) {
      const rad = cell * (st.game === 'chess' ? .46 : st.game === 'othello' ? .40 : .38) * (scale || 1);
      HA.BoardPieces2D.draw(ctx, st.game, kind, side, x, y, rad, opts);
      return;
    }
    // fallback tối thiểu nếu file vẽ quân chưa nạp
    const r = cell * .38 * (scale || 1);
    const dark = side === 'b';
    const g = ctx.createRadialGradient(-r * .3, -r * .35, 2, 0, 0, r);
    g.addColorStop(0, dark ? '#2a3446' : '#eef4ff');
    g.addColorStop(1, dark ? '#0d1420' : '#a8bdd6');
    ctx.save(); ctx.translate(x, y);
    if (opts && opts.sy !== undefined) ctx.scale(1, opts.sy);
    if (opts && opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    ctx.restore();
  }

  function drawEffects() {
    for (const b of beams) {
      const a = Math.max(0, b.life / b.max);
      const g = ctx.createLinearGradient(b.x1, b.y1, b.x2, b.y2);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, b.color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = a;
      ctx.strokeStyle = g;
      ctx.lineWidth = b.wide || 2;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const g of glows) {
      const k = Math.min(1, g.t / g.dur);
      const rr = g.r * (0.5 + k * 0.9);
      const gr = ctx.createRadialGradient(g.x, g.y, 1, g.x, g.y, rr);
      gr.addColorStop(0, 'rgba(255,255,255,' + ((1 - k) * 0.55).toFixed(3) + ')');
      gr.addColorStop(0.35, g.color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (1 - k) * 0.55;
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(g.x, g.y, rr, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (wave) {
      const k = Math.min(1, wave.t / wave.dur);
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wave.x, wave.y, cell * 0.3 + k * wave.r, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.35;
      ctx.beginPath(); ctx.arc(wave.x, wave.y, cell * 0.2 + k * wave.r * 0.7, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (fxLevel) for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const r of rings) {
      const a = Math.max(0, r.life / r.max);
      ctx.globalAlpha = a * 0.35;
      ctx.strokeStyle = r.color; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = a;
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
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
      ctx.fillStyle = 'rgba(4,8,14,.74)';
      ctx.fillRect(0, H2 * .33, W2, H2 * .21);
      ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(cell * .82)}px sans-serif`;
      ctx.fillStyle = banner.color;
      ctx.fillText(banner.text, W2 / 2, H2 * .43);
      if (banner.sub) {
        ctx.font = `700 ${Math.round(cell * .30)}px sans-serif`;
        ctx.fillStyle = 'rgba(232,242,255,.82)';
        ctx.fillText(banner.sub, W2 / 2, H2 * .50);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (flashT > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (Math.min(1, flashT / 0.22) * 0.18).toFixed(3) + ')';
      ctx.fillRect(0, 0, W2, H2);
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
      ctx.fillStyle = 'rgba(4,8,14,.74)';
      ctx.fillRect(0, H2 * .33, W2, H2 * .21);
      ctx.font = `900 ${Math.round(cell * .82)}px sans-serif`;
      ctx.fillStyle = banner.color;
      ctx.fillText(banner.text, W2 / 2, H2 * .43);
      if (banner.sub) {
        ctx.font = `700 ${Math.round(cell * .30)}px sans-serif`;
        ctx.fillStyle = 'rgba(232,242,255,.82)';
        ctx.fillText(banner.sub, W2 / 2, H2 * .50);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // ---------- loop ----------
  function loop(ts) {
    if (!active()) { raf = 0; return; }
    if (!canvas || !st) { raf = requestAnimationFrame(loop); return; }
    const dt = Math.min(.05, (ts - last) / 1000); last = ts;
    if (previewOpen) { raf = requestAnimationFrame(loop); return; }
    // hit-stop rất ngắn cho khoảnh khắc chiếu bí; chỉ làm chậm hiệu ứng, không khoá input
    const fdt = freeze > 0 ? dt * 0.2 : dt;
    if (freeze > 0) freeze = Math.max(0, freeze - dt);
    if (flashT > 0) flashT = Math.max(0, flashT - dt);
    setupCanvas();
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= fdt; p.x += p.vx * fdt; p.y += p.vy * fdt; p.vy += 240 * fdt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life -= fdt; r.r += fdt * 150;
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = labels.length - 1; i >= 0; i--) {
      const l = labels[i]; l.life -= fdt; l.y -= fdt * 22;
      if (l.life <= 0) labels.splice(i, 1);
    }
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= fdt; if (beams[i].life <= 0) beams.splice(i, 1);
    }
    if (wave) { wave.t += fdt; if (wave.t > wave.dur) wave = null; }
    for (let i = glows.length - 1; i >= 0; i--) { glows[i].t += fdt; if (glows[i].t > glows[i].dur) glows.splice(i, 1); }
    for (let i = flips.length - 1; i >= 0; i--) {
      flips[i].t += fdt;
      if (flips[i].t > (flips[i].delay || 0) + (flips[i].dur || .3) + .06) flips.splice(i, 1);
    }
    for (let i = moves.length - 1; i >= 0; i--) { moves[i].t += dt; if (moves[i].t > moves[i].dur) moves.splice(i, 1); }
    for (let i = drops.length - 1; i >= 0; i--) { drops[i].t += dt; if (drops[i].t > drops[i].dur) drops.splice(i, 1); }
    for (let i = slides.length - 1; i >= 0; i--) { slides[i].t += dt; if (slides[i].t > slides[i].dur) slides.splice(i, 1); }
    if (threeReady) {
      const cl = view === '3d' ? slides.find(s => s.kind === 'clash3d') : null;
      three.setClash(cl ? Math.min(1, cl.t / cl.dur) : -1, cl || null);
    }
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

  // ---------- xem thử quân 3D ----------
  function renderPreviewUi() {
    const list = $('#preview-list'), sides = $('#preview-side');
    if (!list || !sides) return;
    list.innerHTML = (PREVIEW_PIECES[st ? st.game : type] || []).map(([k, n]) =>
      `<button data-pkind="${k}" class="${k === previewKind ? 'on' : ''}">${n}</button>`).join('');
    const pairs = type === 'xiangqi' ? [['r','Đỏ'],['b','Đen']] : [['w','Trắng'],['b','Đen']];
    sides.innerHTML = '<span>PHE</span>' + pairs.map(([v, n]) =>
      `<button data-pside="${v}" class="${v === previewSide ? 'on' : ''}">${n}</button>`).join('');
    list.querySelectorAll('[data-pkind]').forEach(b => b.addEventListener('click', () => {
      previewKind = b.dataset.pkind; renderPreviewUi(); applyPreview();
    }));
    sides.querySelectorAll('[data-pside]').forEach(b => b.addEventListener('click', () => {
      previewSide = b.dataset.pside; renderPreviewUi(); applyPreview();
    }));
  }
  function applyPreview() { if (threeReady) three.setPreview({ kind: previewKind, side: previewSide, yaw: 0, pitch: 0.34, dist: 2.4 }); }
  function previewLoop() {
    if (!previewOpen || !threeReady) { previewRaf = 0; return; }
    three.frame(0.016);
    previewRaf = requestAnimationFrame(previewLoop);
  }
  function openPreview() {
    if (!ensure3d()) {
      const n = $('#board3d-note'); if (n) n.textContent = 'Không mở được 3D — dùng bàn 2D.';
      return;
    }
    previewOpen = true;
    previewKind = (PREVIEW_PIECES[type] || [['k','Vua']])[0][0];
    previewSide = type === 'xiangqi' ? 'r' : 'w';
    const m = $('#modal-piece-preview'); if (m) m.classList.add('show');
    document.body.classList.add('modal-open');
    renderPreviewUi();
    three.init($('#preview-canvas'));
    applyPreview();
    if (!previewRaf) previewRaf = requestAnimationFrame(previewLoop);
  }
  function closePreview() {
    if (!previewOpen) return;
    previewOpen = false;
    if (previewRaf) cancelAnimationFrame(previewRaf); previewRaf = 0;
    if (threeReady) {
      three.setPreview(null);
      const cv = $('#board-3d'); if (cv) three.init(cv);
      three.reset(st);
    }
    const m = $('#modal-piece-preview'); if (m) m.classList.remove('show');
    document.body.classList.remove('modal-open');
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
    if (new URLSearchParams(location.search).get('3d') === '0') {
      threeFailed = true; view = '2d'; syncModeUi();
      const b3 = $('#board-view-seg [data-view="3d"]');
      if (b3) { b3.disabled = true; b3.title = '3D bị tắt bằng ?3d=0'; }
      const n0 = $('#board3d-note'); if (n0) n0.textContent = '3D đã tắt bằng ?3d=0';
    }
    const pm = $('#modal-piece-preview');
    if (pm) {
      const pxBtn = pm.querySelector('.modal-x');
      if (pxBtn) pxBtn.addEventListener('click', closePreview);
      pm.addEventListener('click', e => { if (e.target === pm) closePreview(); });
    }
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && previewOpen) closePreview(); });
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
      else if (a === 'board-preview') openPreview();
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
      if (info) playFx(info);
      if (st.status !== 'playing') {
        const txt = st.winner ? HA.Board.sideName(st.winner, type) + ' THẮNG' : 'HÒA';
        const sub = info && info.checkmate ? 'CHIẾU BÍ' : info && info.stalemate ? 'HẾT NƯỚC · HÒA' : 'KẾT THÚC';
        endReason = sub;
        banner = { text: txt, sub, t: 0, color: st.winner ? '#ffd75e' : '#cfe3ff' };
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
