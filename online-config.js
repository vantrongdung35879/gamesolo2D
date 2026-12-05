/* Cấu hình kết nối online. Không chứa secret. */
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  let url = q.get('ws');
  if (!url) {
    const defaultPort = '8787';
    if (location.protocol === 'file:') url = 'ws://localhost:' + defaultPort;
    else if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') url = 'ws://localhost:' + defaultPort;
    else url = 'wss://' + location.hostname + '/ws';
  }
  window.HA = window.HA || {};
  window.HA.ONLINE_CONFIG = {
    url,
    enabled: q.get('offline') !== '1',
    saved: { code: '', token: '' }
  };
  try {
    const s = localStorage.getItem('ha_online');
    if (s) Object.assign(window.HA.ONLINE_CONFIG.saved, JSON.parse(s));
  } catch (e) { /* ignore */ }
})();
