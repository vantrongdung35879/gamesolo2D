/* Hustle Arena — board-online.js — phòng cờ 1v1 qua WebSocket server-authoritative. */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const cfg = HA.ONLINE_CONFIG || { url: '' };
  const $ = s => document.querySelector(s);
  let ws = null, code = '', seat = -1, token = '', state = null, timer = null;
  const pending = [];

  function status(t) { if (HA.BoardUI) HA.BoardUI.setOnlineStatus(t); }
  function connect() {
    if (!cfg.url) { status('Chưa cấu hình server. Chạy node server.js.'); return; }
    if (ws && ws.readyState <= 1) return;
    try { ws = new WebSocket(cfg.url); } catch (e) { status('Lỗi kết nối: ' + e.message); return; }
    status('Đang kết nối…');
    ws.onopen = () => {
      status('Đã nối server · ' + cfg.url);
      while (pending.length) ws.send(JSON.stringify(pending.shift()));
      const saved = sessionStorage.getItem("ha_board_session");
      if (saved) {
        try {
          const o = JSON.parse(saved);
          if (o.code && o.token) send({ t: 'bReconnect', code: o.code, token: o.token });
        } catch (e) { /* ignore */ }
      }
    };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t !== 'bState') return;
      if (m.kind === 'joined') {
        code = m.code; seat = m.seat; token = m.token; state = m.state;
        try { sessionStorage.setItem("ha_board_session", JSON.stringify({ code, token })); } catch (err) {}
        status('Vào phòng ' + code + (seat === 0 ? ' · bạn đi trước' : ' · bạn đi sau'));
        $('#board-code').value = code;
        if (HA.BoardUI) HA.BoardUI.loadOnline(state, null);
      } else if (m.kind === 'move' || m.kind === 'new') {
        state = m.state;
        if (HA.BoardUI) HA.BoardUI.loadOnline(state, m.info || null);
      } else if (m.kind === 'room') {
        status((m.note || 'Phòng: ' + m.room.code) + ' · ' + m.room.count + '/2');
      } else if (m.t === 'error') status(m.msg || m.code);
    };
    ws.onclose = () => { status('Mất kết nối server'); schedule(); };
    ws.onerror = () => status('Lỗi WebSocket');
  }
  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; if (seat >= 0 && token) connect(); }, 1500);
  }
  function send(o) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
    else if (ws && ws.readyState === 0) pending.push(o);
    else { status('Chưa nối server'); connect(); if (ws && ws.readyState === 0) pending.push(o); }
  }
  function mySide() {
    if (!state) return null;
    const first = state.game === 'xiangqi' ? 'r' : state.game === 'chess' ? 'w' : 'b';
    return seat === 0 ? first : (first === 'b' ? 'w' : 'b');
  }
  HA.BoardOnline = {
    connect,
    create() { connect(); send({ t: 'bCreate', game: HA.BoardUI.type }); },
    join(c) { if (!c) { status('Nhập mã phòng'); return; } connect(); send({ t: 'bJoin', code: c }); },
    leave() {
      if (seat >= 0) { send({ t: 'bLeave' }); try { sessionStorage.removeItem("ha_board_session"); } catch (e) {} }
      seat = -1; code = ''; token = ''; state = null;
    },
    send(info) {
      if (!info) return;
      send({ t: 'bMove', mv: { x: info.fromX, y: info.fromY, x2: info.x, y2: info.y } });
    },
    canMove() { return !!state && seat >= 0 && state.turn === mySide(); },
    get connected() { return !!ws && ws.readyState === 1; },
    get state() { return state; },
    get seat() { return seat; },
    get code() { return code; },
    get mySide() { return mySide(); }
  };
  window.addEventListener('load', () => { if (HA.BoardUI) HA.BoardUI.setOnline(HA.BoardOnline); });
})();
