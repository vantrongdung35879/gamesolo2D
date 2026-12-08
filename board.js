/* Hustle Arena — board.js
 * Luật chơi và AI cho 3 môn: Cờ tướng, Cờ vua, Cờ lật trắng đen.
 * Không dùng DOM/Canvas; dùng chung cho client và server (vm).
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};

  const SIDES = { r: 'b', b: 'r', w: 'b' }; // đối lập; chess dùng w/b
  const NAME = {
    xiangqi: {
      k: ['Tướng', 'General'], a: ['Sĩ', 'Advisor'], e: ['Tượng', 'Elephant'],
      h: ['Mã', 'Horse'], r: ['Xe', 'Chariot'], c: ['Pháo', 'Cannon'], p: ['Tốt', 'Soldier']
    },
    chess: {
      k: ['Vua', 'King'], q: ['Hậu', 'Queen'], r: ['Xe', 'Rook'],
      b: ['Tượng', 'Bishop'], n: ['Mã', 'Knight'], p: ['Tốt', 'Pawn']
    }
  };

  function emptyBoard(w, h) {
    return Array.from({ length: h }, () => Array(w).fill(null));
  }
  function piece(t, s) { return { t, s }; }
  function cloneState(st) {
    return {
      game: st.game,
      w: st.w, h: st.h,
      board: st.board.map(row => row.map(p => p ? { t: p.t, s: p.s } : null)),
      turn: st.turn, status: st.status, winner: st.winner,
      hist: st.hist.slice(), check: !!st.check,
      castling: st.castling ? Object.assign({}, st.castling) : null,
      ep: st.ep ? { x: st.ep.x, y: st.ep.y } : null,
      halfmove: st.halfmove || 0, fullmove: st.fullmove || 1,
      lastMove: st.lastMove ? Object.assign({}, st.lastMove) : null
    };
  }
  function inside(st, x, y) { return x >= 0 && y >= 0 && x < st.w && y < st.h; }
  function other(s, game) { if (game === 'chess' || game === 'othello') return s === 'b' ? 'w' : 'b'; return s === 'r' ? 'b' : 'r'; }
  function sideName(s, game) {
    if (game === 'chess') return s === 'w' ? 'Trắng' : 'Đen';
    return s === 'r' ? 'Đỏ' : 'Đen';
  }

  // ---------- KHỞI TẠO ----------
  function createGame(type) {
    if (type === 'xiangqi') return createXiangqi();
    if (type === 'chess') return createChess();
    return createOthello();
  }

  function createXiangqi() {
    const st = {
      game: 'xiangqi', w: 9, h: 10, board: emptyBoard(9, 10), turn: 'r',
      status: 'playing', winner: null, hist: [], check: false,
      castling: null, ep: null, halfmove: 0, fullmove: 1, lastMove: null
    };
    const back = ['r', 'h', 'e', 'a', 'k', 'a', 'e', 'h', 'r'];
    for (let x = 0; x < 9; x++) {
      st.board[0][x] = piece(back[x], 'b');
      st.board[9][x] = piece(back[x], 'r');
    }
    st.board[2][1] = piece('c', 'b'); st.board[2][7] = piece('c', 'b');
    st.board[7][1] = piece('c', 'r'); st.board[7][7] = piece('c', 'r');
    for (const x of [0, 2, 4, 6, 8]) {
      st.board[3][x] = piece('p', 'b');
      st.board[6][x] = piece('p', 'r');
    }
    return st;
  }

  function createChess() {
    const st = {
      game: 'chess', w: 8, h: 8, board: emptyBoard(8, 8), turn: 'w',
      status: 'playing', winner: null, hist: [], check: false,
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      ep: null, halfmove: 0, fullmove: 1, lastMove: null
    };
    const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    for (let x = 0; x < 8; x++) {
      st.board[0][x] = piece(back[x], 'b');
      st.board[1][x] = piece('p', 'b');
      st.board[6][x] = piece('p', 'w');
      st.board[7][x] = piece(back[x], 'w');
    }
    return st;
  }

  function createOthello() {
    const st = {
      game: 'othello', w: 8, h: 8, board: emptyBoard(8, 8), turn: 'b',
      status: 'playing', winner: null, hist: [], check: false,
      castling: null, ep: null, halfmove: 0, fullmove: 1, lastMove: null, passed: false
    };
    st.board[3][3] = piece('d', 'w');
    st.board[4][4] = piece('d', 'w');
    st.board[3][4] = piece('d', 'b');
    st.board[4][3] = piece('d', 'b');
    return st;
  }

  // ---------- CỜ TƯỚNG ----------
  function xqInPalace(p, x, y, s) {
    if (x < 3 || x > 5) return false;
    return s === 'r' ? y >= 7 && y <= 9 : y >= 0 && y <= 2;
  }
  function xqRiver(side, y) { return side === 'r' ? y <= 4 : y >= 5; }

  function xqPseudo(st, x, y) {
    const p = st.board[y][x], s = p.s, out = [];
    const push = (nx, ny, extra) => {
      if (!inside(st, nx, ny)) return;
      const q = st.board[ny][nx];
      if (q && q.s === s) return;
      out.push(Object.assign({ x: nx, y: ny, cap: !!q }, extra || {}));
    };
    const dir = s === 'r' ? -1 : 1;
    if (p.t === 'k') {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (xqInPalace(p, nx, ny, s)) push(nx, ny);
      }
      // phi tướng: cùng đường dọc, không có quân cản
      for (let ny = y + dir; ny >= 0 && ny < 10; ny += dir) {
        const q = st.board[ny][x];
        if (!q) continue;
        if (q.t === 'k' && q.s !== s) out.push({ x, y: ny, cap: true, flying: true });
        break;
      }
    } else if (p.t === 'a') {
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (xqInPalace(p, nx, ny, s)) push(nx, ny);
      }
    } else if (p.t === 'e') {
      for (const [dx, dy] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
        const nx = x + dx, ny = y + dy;
        if (xqRiver(s, ny) || !inside(st, nx, ny)) continue;
        if (st.board[y + dy / 2][x + dx / 2]) continue; // tượng mắt
        push(nx, ny);
      }
    } else if (p.t === 'h') {
      for (const [dx, dy] of [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!inside(st, nx, ny)) continue;
        const legX = Math.abs(dx) === 2 ? x + Math.sign(dx) : x;
        const legY = Math.abs(dy) === 2 ? y + Math.sign(dy) : y;
        if (st.board[legY][legX]) continue; // mã chân
        push(nx, ny);
      }
    } else if (p.t === 'r' || p.t === 'c') {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of dirs) {
        let nx = x + dx, ny = y + dy, screen = 0;
        while (inside(st, nx, ny)) {
          const q = st.board[ny][nx];
          if (p.t === 'r') {
            if (!q) push(nx, ny);
            else { if (q.s !== s) push(nx, ny); break; }
          } else {
            if (!q) { if (screen === 0) push(nx, ny); }
            else if (screen === 0) screen = 1;
            else { if (q.s !== s) push(nx, ny); break; }
          }
          nx += dx; ny += dy;
        }
      }
    } else if (p.t === 'p') {
      push(x, y + dir);
      if (xqRiver(s, y)) { push(x - 1, y); push(x + 1, y); }
    }
    return out;
  }

  // ---------- CỜ VUA ----------
  function chPseudo(st, x, y, legalOnly) {
    const p = st.board[y][x], s = p.s, out = [];
    const push = (nx, ny, extra) => {
      if (!inside(st, nx, ny)) return;
      const q = st.board[ny][nx];
      if (q && q.s === s) return;
      out.push(Object.assign({ x: nx, y: ny, cap: !!q }, extra || {}));
    };
    const dir = s === 'w' ? -1 : 1;
    if (p.t === 'p') {
      if (!st.board[y + dir][x]) {
        push(x, y + dir, y + dir === 0 || y + dir === 7 ? { promo: true } : {});
        const start = s === 'w' ? 6 : 1;
        if (y === start && !st.board[y + dir * 2][x]) push(x, y + dir * 2);
      }
      for (const dx of [-1, 1]) {
        const nx = x + dx, ny = y + dir;
        if (!inside(st, nx, ny)) continue;
        const q = st.board[ny][nx];
        if (q && q.s !== s) push(nx, ny, ny === 0 || ny === 7 ? { promo: true } : {});
        else if (st.ep && st.ep.x === nx && st.ep.y === ny) push(nx, ny, { ep: true });
      }
    } else if (p.t === 'n') {
      for (const [dx, dy] of [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]]) push(x + dx, y + dy);
    } else if (p.t === 'b') {
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        let nx = x + dx, ny = y + dy;
        while (inside(st, nx, ny)) {
          const q = st.board[ny][nx];
          if (q) { if (q.s !== s) push(nx, ny); break; }
          push(nx, ny); nx += dx; ny += dy;
        }
      }
    } else if (p.t === 'r') {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let nx = x + dx, ny = y + dy;
        while (inside(st, nx, ny)) {
          const q = st.board[ny][nx];
          if (q) { if (q.s !== s) push(nx, ny); break; }
          push(nx, ny); nx += dx; ny += dy;
        }
      }
    } else if (p.t === 'q') {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        let nx = x + dx, ny = y + dy;
        while (inside(st, nx, ny)) {
          const q = st.board[ny][nx];
          if (q) { if (q.s !== s) push(nx, ny); break; }
          push(nx, ny); nx += dx; ny += dy;
        }
      }
    } else if (p.t === 'k') {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) push(x + dx, y + dy);
      if (!legalOnly && st.castling) {
        const base = s === 'w' ? 7 : 0;
        const kSide = s === 'w' ? 'wK' : 'bK', qSide = s === 'w' ? 'wQ' : 'bQ';
        const king = st.board[base][4];
        if (king && king.t === 'k' && king.s === s && !inCheck(st, s)) {
          if (st.castling[kSide] && !st.board[base][5] && !st.board[base][6] &&
              st.board[base][7] && st.board[base][7].t === 'r' && st.board[base][7].s === s &&
              !attacked(st, 5, base, other(s, st.game)) && !attacked(st, 6, base, other(s, st.game))) {
            out.push({ x: 6, y: base, castle: 'K' });
          }
          if (st.castling[qSide] && !st.board[base][1] && !st.board[base][2] && !st.board[base][3] &&
              st.board[base][0] && st.board[base][0].t === 'r' && st.board[base][0].s === s &&
              !attacked(st, 3, base, other(s, st.game)) && !attacked(st, 2, base, other(s, st.game))) {
            out.push({ x: 2, y: base, castle: 'Q' });
          }
        }
      }
    }
    return out;
  }

  // ---------- CỜ LẬT ----------
  function ottoFlips(st, x, y, s) {
    if (st.board[y][x]) return [];
    const flips = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      let nx = x + dx, ny = y + dy, line = [];
      while (inside(st, nx, ny) && st.board[ny][nx] && st.board[ny][nx].s !== s) {
        line.push({ x: nx, y: ny }); nx += dx; ny += dy;
      }
      if (line.length && inside(st, nx, ny) && st.board[ny][nx] && st.board[ny][nx].s === s) {
        for (const q of line) flips.push(q);
      }
    }
    return flips;
  }

  function findKing(st, s) {
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const p = st.board[y][x];
      if (p && p.s === s && p.t === 'k') return { x, y };
    }
    return null;
  }

  function attacked(st, x, y, bySide) {
    // kiểm tra bằng pseudo-move của đối phương, không đệ quy legal
    for (let sy = 0; sy < st.h; sy++) for (let sx = 0; sx < st.w; sx++) {
      const p = st.board[sy][sx];
      if (!p || p.s !== bySide) continue;
      let moves;
      if (st.game === 'xiangqi') moves = xqPseudo(st, sx, sy);
      else if (st.game === 'chess') moves = chPseudo(st, sx, sy, true);
      else continue;
      for (const m of moves) if (m.x === x && m.y === y) return true;
    }
    return false;
  }

  function inCheck(st, s) {
    if (st.game === 'othello') return false;
    const k = findKing(st, s);
    if (!k) return true;
    return attacked(st, k.x, k.y, other(s, st.game));
  }

  function legalMoves(st, x, y) {
    if (!inside(st, x, y) || st.status !== 'playing') return [];
    const p = st.board[y][x];
    if (st.game === 'othello') {
      const flips = ottoFlips(st, x, y, st.turn);
      return flips.length ? [{ x, y, flips, special: 'flip' }] : [];
    }
    if (!p || p.s !== st.turn) return [];
    let list;
    if (st.game === 'xiangqi') list = xqPseudo(st, x, y);
    else if (st.game === 'chess') list = chPseudo(st, x, y, false);
    else return [];
    const out = [];
    for (const m of list) {
      const ns = cloneState(st);
      if (m.flying) { ns.board[m.y][m.x] = ns.board[y][x]; ns.board[y][x] = null; }
      else applyOnBoard(ns, x, y, m);
      if (!inCheck(ns, st.turn)) out.push(m);
    }
    return out;
  }

  function applyOnBoard(st, x, y, m) {
    const p = st.board[y][x];
    let dest = m;
    if (st.game === 'chess' && m.promo) dest = Object.assign({}, m, { promo: m.promoTo || 'q' });
    st.board[y][x] = null;
    if (st.game === 'chess' && dest.ep) {
      const cy = y;
      st.board[cy][dest.x] = null;
    }
    if (st.game === 'chess' && dest.castle === 'K') {
      const base = p.s === 'w' ? 7 : 0;
      st.board[base][5] = st.board[base][7];
      st.board[base][7] = null;
    } else if (st.game === 'chess' && dest.castle === 'Q') {
      const base = p.s === 'w' ? 7 : 0;
      st.board[base][3] = st.board[base][0];
      st.board[base][0] = null;
    }
    st.board[dest.y][dest.x] = p;
    if (dest.promo) st.board[dest.y][dest.x] = piece(dest.promo, p.s);
  }

  function allMoves(st, s) {
    const out = [];
    for (let sy = 0; sy < st.h; sy++) for (let sx = 0; sx < st.w; sx++) {
      const y = sy, x = sx;
      const p = st.board[y][x];
      if (st.game === 'othello') {
        if (p) continue;
        const flips = ottoFlips(st, x, y, s);
        if (flips.length) out.push({ x, y, x2: x, y2: y, flips, special: 'flip' });
        continue;
      }
      if (!p || p.s !== s) continue;
      for (const m of legalMoves(st, x, y)) out.push(Object.assign({}, m, { x: sx, y: sy, x2: m.x, y2: m.y }));
    }
    return out;
  }

  function applyMove(st, mv) {
    if (st.status !== 'playing') return null;
    const p = st.board[mv.y][mv.x];
    const movingSide = st.turn;
    if (st.game !== 'othello' && (!p || p.s !== movingSide)) return null;
    const moves = legalMoves(st, mv.x, mv.y);
    const m = moves.find(q => (st.game === 'othello' || (q.x === mv.x2 && q.y === mv.y2)));
    if (!m) return null;
    // Giữ đúng quân phong cấp do người chơi chọn (Hậu/Xe/Tượng/Mã), cả offline lẫn online.
    if (m.promo && ['q', 'r', 'b', 'n'].indexOf(mv.promoTo) >= 0) m.promoTo = mv.promoTo;
    const before = cloneState(st);
    const captured = st.board[mv.y2][mv.x2] ? { t: st.board[mv.y2][mv.x2].t, s: st.board[mv.y2][mv.x2].s } : null;
    if (st.game === 'othello') {
      st.board[mv.y2][mv.x2] = piece('d', movingSide);
      for (const f of m.flips) st.board[f.y][f.x] = piece('d', movingSide);
    } else {
      applyOnBoard(st, mv.x, mv.y, m);
    }
    const info = {
      type: st.game, fromX: mv.x, fromY: mv.y, x: mv.x2, y: mv.y2,
      piece: p ? p.t : 'd', side: p ? p.s : st.turn, captured,
      special: m.flying ? 'flying' : m.castle ? 'castle' : m.ep ? 'enpassant' : m.promo ? 'promo' : m.flips ? 'flip' : '',
      flips: m.flips || null, castle: m.castle || null, promo: m.promo || null,
      promoTo: m.promo ? (m.promoTo || 'q') : null,
      turnBefore: st.turn
    };
    st.lastMove = { x1: mv.x, y1: mv.y, x2: mv.x2, y2: mv.y2 };
    st.hist.push(before);
    st.halfmove = (captured || (p && p.t === 'p')) ? 0 : st.halfmove + 1;
    if (st.game === 'chess') {
      st.castling = st.castling || {};
      if (p.t === 'k') { if (p.s === 'w') { st.castling.wK = false; st.castling.wQ = false; } else { st.castling.bK = false; st.castling.bQ = false; } }
      if (p.t === 'r' && mv.x === 7 && mv.y === 7) st.castling.wK = false;
      if (p.t === 'r' && mv.x === 0 && mv.y === 7) st.castling.wQ = false;
      if (p.t === 'r' && mv.x === 7 && mv.y === 0) st.castling.bK = false;
      if (p.t === 'r' && mv.x === 0 && mv.y === 0) st.castling.bQ = false;
      st.ep = p.t === 'p' && Math.abs(mv.y2 - mv.y) === 2 ? { x: mv.x, y: (mv.y + mv.y2) / 2 } : null;
      if (st.turn === 'b') st.fullmove++;
    }
    st.turn = other(st.turn, st.game);
    st.check = inCheck(st, st.turn);

    const nextMoves = allMoves(st, st.turn);
    if (st.game === 'othello') {
      if (!nextMoves.length) {
        const next = allMoves(st, other(st.turn, st.game));
        if (!next.length) finishScore(st);
        else { st.passed = true; st.turn = other(st.turn, st.game); }
      }
    } else if (!nextMoves.length) {
      // Hết nước cho bên vừa tới lượt:
      //  - đang bị chiếu  -> chiếu bí, bên vừa đi thắng
      //  - không bị chiếu -> stalemate, hòa (áp dụng chung cho chess và xiangqi)
      if (st.check) {
        st.status = 'win';
        st.winner = other(st.turn, st.game);
        info.checkmate = true;
      } else {
        st.status = 'draw';
        st.winner = null;
        info.stalemate = true;
      }
    } else if (st.halfmove >= 100) {
      st.status = 'draw'; st.winner = null;
    }
    return info;
  }

  function finishScore(st) {
    let d = 0;
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const p = st.board[y][x];
      if (!p) continue;
      d += p.s === 'b' ? 1 : -1;
    }
    st.status = 'done';
    st.winner = d === 0 ? null : d > 0 ? 'b' : 'w';
  }

  function undo(st) {
    if (!st.hist.length) return false;
    const prev = st.hist.pop();
    for (const k of Object.keys(prev)) st[k] = prev[k];
    st.hist = st.hist;
    return true;
  }

  // ---------- ĐÁNH GIÁ + AI ----------
  const VAL = {
    xiangqi: { k: 10000, r: 900, c: 450, h: 400, e: 200, a: 200, p: 100 },
    chess: { k: 10000, q: 900, r: 500, b: 330, n: 320, p: 100 }
  };
  function evaluate(st, s) {
    if (st.game === 'othello') {
      let d = 0;
      for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
        const p = st.board[y][x];
        if (!p) continue;
        const corner = (x === 0 || x === 7) && (y === 0 || y === 7);
        d += (p.s === s ? 1 : -1) * (corner ? 12 : 1);
      }
      return d;
    }
    const table = VAL[st.game], me = s, op = other(s, st.game);
    let score = 0;
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const p = st.board[y][x];
      if (!p) continue;
      const v = table[p.t] || 0;
      score += p.s === me ? v : -v;
      if (p.t === 'p' && st.game === 'chess') {
        const adv = p.s === 'w' ? 7 - y : y;
        score += (p.s === me ? 1 : -1) * adv * 8;
      }
    }
    if (inCheck(st, op)) score += 35;
    if (inCheck(st, me)) score -= 45;
    return score;
  }

  function search(st, depth, alpha, beta, s) {
    if (depth <= 0 || st.status !== 'playing') return evaluate(st, s);
    const moves = allMoves(st, st.turn);
    if (!moves.length) return evaluate(st, s);
    moves.sort((a, b) => (b.cap ? 1 : 0) - (a.cap ? 1 : 0));
    if (st.turn === s) {
      let best = -Infinity;
      for (const m of moves) {
        const ns = cloneState(st);
        applyMove(ns, { x: m.x, y: m.y, x2: m.x2, y2: m.y2 });
        best = Math.max(best, search(ns, depth - 1, alpha, beta, s));
        alpha = Math.max(alpha, best);
        if (alpha >= beta) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of moves) {
      const ns = cloneState(st);
      applyMove(ns, { x: m.x, y: m.y, x2: m.x2, y2: m.y2 });
      best = Math.min(best, search(ns, depth - 1, alpha, beta, s));
      beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
    return best;
  }

  function aiMove(st, difficulty) {
    if (st.status !== 'playing') return null;
    const moves = allMoves(st, st.turn);
    if (!moves.length) return null;
    const depth = difficulty === 'hard' ? 2 : difficulty === 'easy' ? 0 : 1;
    const s = st.turn;
    let best = null, bestScore = -Infinity;
    for (const m of moves) {
      const ns = cloneState(st);
      const info = applyMove(ns, { x: m.x, y: m.y, x2: m.x2, y2: m.y2 });
      let sc = search(ns, depth - 1, -Infinity, Infinity, s);
      if (difficulty === 'easy') sc += (Math.random() - 0.5) * 220;
      if (m.cap) sc += 5;
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    return best ? { x: best.x, y: best.y, x2: best.x2, y2: best.y2 } : null;
  }

  function label(st, x, y) {
    const p = st.board[y][x];
    if (!p) return '';
    if (st.game === 'othello') return p.s === 'b' ? 'Đen' : 'Trắng';
    const names = NAME[st.game][p.t] || [p.t];
    return names[0] + ' ' + sideName(p.s, st.game);
  }

  HA.Board = {
    createGame, cloneState, legalMoves, allMoves, applyMove, undo, aiMove,
    inCheck, evaluate, label, sideName, other, ottoFlips,
    GAMES: [
      { id: 'xiangqi', name: 'Cờ Tướng', desc: '9×10 · tướng, sĩ, tượng, mã, xe, pháo, tốt · phi tướng · chiếu' },
      { id: 'chess', name: 'Cờ Vua', desc: '8×8 · nhập thành · ăn qua đường · phong quân · chiếu' },
      { id: 'othello', name: 'Cờ Lật', desc: '8×8 · lật quân · đi qua · tính điểm' }
    ]
  };
})();
