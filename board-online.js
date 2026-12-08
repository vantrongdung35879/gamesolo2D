/* Hustle Arena — board-online.js
 * Phòng cờ online: tạo/join bằng mã, chọn bên, đồng bộ nước đi, xin đi lại,
 * xin hoà, đầu hàng, đấu lại, reconnect. Server xác thực luật.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const cfg = HA.ONLINE_CONFIG || { url: '' };
  const $ = s => document.querySelector(s);
  let ws = null, code = '', seat = -1, token = '', state = null, timer = null, moves = [];
  let room = null, connected = false;
  const pending = [];

  function status(t) { if (HA.BoardUI) HA.BoardUI.setOnlineStatus(t); }
  function connect() {
    if (!cfg.url) { status('Chưa cấu hình server. Chạy node server.js hoặc nhập WSS.'); return; }
    if (ws && ws.readyState <= 1) return;
    try { ws = new WebSocket(cfg.url); } catch (e) { status('Lỗi kết nối: ' + e.message); return; }
    status('Đang kết nối…');
    ws.onopen = () => {
      connected = true;
      status('Đã nối server · ' + cfg.url);
      while (pending.length) ws.send(JSON.stringify(pending.shift()));
      const saved = sessionStorage.getItem('ha_board_session');
      if (saved) {
        try {
          const o = JSON.parse(saved);
          if (o.code && o.token) send({ t: 'bReconnect', code: o.code, token: o.token });
        } catch (e) { /* ignore */ }
      }
    };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'server') { status(m.msg || 'Máy chủ đang bảo trì'); return; }
      if (m.t === 'error') { status(m.msg || m.code); return; }
      if (m.t === 'ping') { send({ t: 'pong', ts: m.ts || 0 }); return; }
      if (m.t !== 'bState') return;
      if (m.room) room = m.room;
      if (m.kind === 'joined') {
        code = m.code; seat = m.seat; token = m.token; state = m.state; moves = m.moves || [];
        try { sessionStorage.setItem('ha_board_session', JSON.stringify({ code, token })); } catch (err) {}
        const side = m.room && m.room.sides ? m.room.sides[seat] : '';
        status('Phòng ' + code + ' · bạn là ' + sideName(side) + (m.resume ? ' · đã nối lại' : ''));
        $('#board-code').value = code;
        if (HA.BoardUI) HA.BoardUI.loadOnline(state, null, moves);
      } else if (m.kind === 'move') {
        state = m.state;
        if (m.moves) moves = m.moves;
        if (HA.BoardUI) HA.BoardUI.loadOnline(state, m.info || null, moves);
        if (m.note) status(m.note);
      } else if (m.kind === 'new') {
        state = m.state; moves = m.moves || [];
        if (HA.BoardUI) HA.BoardUI.loadOnline(state, null, moves);
        status('Ván mới · ' + sideName(HA.BoardUI.online ? HA.BoardUI.online.mySide : ''));
      } else if (m.kind === 'room') {
        status((m.note || 'Phòng ' + m.room.code) + ' · ' + m.room.count + '/2');
      } else if (m.kind === 'offer') {
        status(m.note || 'Đối thủ gửi yêu cầu');
        if (/đi lại/i.test(m.note || '')) {
          if (confirm('Đối thủ xin đi lại. Đồng ý?')) send({ t: 'bUndoAns', ok: true });
          else send({ t: 'bUndoAns', ok: false });
        } else if (/hoà/i.test(m.note || '')) {
          if (confirm('Đối thủ xin hoà. Đồng ý?')) send({ t: 'bDrawAns', ok: true });
          else send({ t: 'bDrawAns', ok: false });
        }
      }
    };
    ws.onclose = () => {
      connected = false;
      status('Mất kết nối server · đang thử lại…');
      schedule();
    };
    ws.onerror = () => { connected = false; status('Lỗi WebSocket'); };
  }
  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; if (seat >= 0 && token) connect(); }, 1600);
  }
  function send(o) {
    if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; }
    if (ws && ws.readyState === 0) { pending.push(o); return true; }
    status('Chưa nối server'); connect();
    if (ws && ws.readyState === 0) pending.push(o);
    return false;
  }
  function sideName(s) {
    if (!s) return '—';
    if (s === 'r') return 'Đỏ';
    if (s === 'b') return 'Đen';
    if (s === 'w') return 'Trắng';
    return s;
  }
  function mySide() {
    if (!state) return null;
    if (room && room.sides) return room.sides[seat] || null;
    const first = state.game === 'xiangqi' ? 'r' : state.game === 'chess' ? 'w' : 'b';
    return seat === 0 ? first : HA.Board.other(first, state.game);
  }

  HA.BoardOnline = {
    connect,
    create(side) {
      connect();
      send({ t: 'bCreate', game: HA.BoardUI.type, side: side || '' });
    },
    join(c) {
      if (!c) { status('Nhập mã phòng'); return; }
      connect(); send({ t: 'bJoin', code: c });
    },
    leave() {
      if (state && state.status === 'playing' && seat >= 0 && !confirm('Rời phòng khi ván đang chơi? Ván sẽ bị bỏ.')) return;
      if (seat >= 0) { send({ t: 'bLeave' }); try { sessionStorage.removeItem('ha_board_session'); } catch (e) {} }
      seat = -1; code = ''; token = ''; state = null; room = null; moves = [];
      status('Đã rời phòng cờ');
    },
    send(info) {
      if (!info) return;
      send({ t: 'bMove', mv: { x: info.fromX, y: info.fromY, x2: info.x, y2: info.y, promoTo: info.promo || 'q' } });
    },
    undoReq() { if (!state) { status('Chưa vào phòng'); return; } send({ t: 'bUndoReq' }); status('Đã xin đi lại…'); },
    drawOffer() { if (!state) return; send({ t: 'bDrawOffer' }); status('Đã xin hoà…'); },
    resign() {
      if (!state) return;
      if (!confirm('Đầu hàng ván này?')) return;
      send({ t: 'bResign' });
    },
    rematch() { if (!state) { status('Chưa vào phòng'); return; } send({ t: 'bRematch' }); status('Đã xin đấu lại…'); },
    copyCode() {
      if (!code) { status('Chưa có mã phòng'); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => status('Đã copy mã ' + code)).catch(() => status('Mã: ' + code));
      else status('Mã: ' + code);
    },
    canMove() { return !!state && seat >= 0 && state.turn === mySide(); },
    get connected() { return connected; },
    get state() { return state; },
    get seat() { return seat; },
    get code() { return code; },
    get mySide() { return mySide(); },
    get room() { return room; },
    _drop() { try { if (ws) ws.close(); } catch (e) {} }
  };
  window.addEventListener('load', () => { if (HA.BoardUI) HA.BoardUI.setOnline(HA.BoardOnline); });
})();
