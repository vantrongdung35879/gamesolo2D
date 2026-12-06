/* Hustle Arena — cấu hình online.
 * Thứ tự ưu tiên: ?ws= → window.HA_ONLINE_URL → localStorage → localhost mặc định.
 * Không suy đoán domain backend từ hostname (GitHub Pages không chạy WebSocket).
 */
(function () {
  'use strict';
  const KEY = 'ha_online_url';
  const q = new URLSearchParams(location.search);

  function normalize(raw) {
    if (!raw) return '';
    let v = String(raw).trim();
    if (!v) return '';
    if (!/^wss?:\/\//i.test(v)) return '';
    if (!v.endsWith('/ws') && !/:\d+/.test(v)) v = v.replace(/\/+$/, '') + '/ws';
    try { new URL(v); } catch (e) { return ''; }
    return v;
  }

  function fromQuery() { return normalize(q.get('ws')); }
  function fromGlobal() { return normalize(window.HA_ONLINE_URL); }
  function fromStorage() {
    try { return normalize(localStorage.getItem(KEY)); } catch (e) { return ''; }
  }
  function isLocalHost() {
    return location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  }

  let url = fromQuery() || fromGlobal() || fromStorage();
  let source = fromQuery() ? 'query' : fromGlobal() ? 'global' : url ? 'storage' : 'none';
  if (!url && isLocalHost()) { url = 'ws://localhost:8787'; source = 'local-default'; }

  const cfg = {
    key: KEY,
    url,
    source,
    enabled: q.get('offline') !== '1',
    securePage: location.protocol === 'https:',
    saved: { code: '', token: '' },
    normalize,
    isLocalHost,
    setUrl(raw) {
      const v = normalize(raw);
      if (!v) return { ok: false, msg: 'Địa chỉ phải bắt đầu bằng ws:// hoặc wss://' };
      if (location.protocol === 'https:' && v.startsWith('ws://') && !/localhost|127\.0\.0\.1/.test(v)) {
        return { ok: false, msg: 'Trang HTTPS không thể nối ws:// không mã hoá. Dùng wss://' };
      }
      cfg.url = v; cfg.source = 'manual';
      try { localStorage.setItem(KEY, v); } catch (e) { /* ignore */ }
      return { ok: true, url: v };
    },
    clearUrl() {
      cfg.url = '';
      cfg.source = 'none';
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },
    statusText() {
      if (!cfg.enabled) return 'Online đang tắt (?offline=1)';
      if (!cfg.url) return 'Chưa cấu hình máy chủ online. Hãy nhập địa chỉ WebSocket hoặc chạy server local.';
      return 'Sẵn sàng kết nối ' + cfg.url;
    }
  };

  try {
    const s = localStorage.getItem('ha_online');
    if (s) Object.assign(cfg.saved, JSON.parse(s));
  } catch (e) { /* ignore */ }

  window.HA = window.HA || {};
  window.HA.ONLINE_CONFIG = cfg;
})();
