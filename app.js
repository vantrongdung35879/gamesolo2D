/* Hustle Arena — app.js — điều hướng màn hình, chọn đấu sĩ/sân, HUD, điều khiển cảm ứng. */
(function () {
  'use strict';
  const HA = window.HA;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const state = {
    mode: 'bot',
    p1: 'kiem_loi',
    p2: 'quyen_hoa',
    p1Weapon: 'none',
    p2Weapon: 'none',
    map: 'rooftop',
    difficulty: 'normal',
    slot: 0,
    filter: 'all',
    layout: {},
    settings: { music: 0.3, sfx: 0.75, quality: 'high', touch: 'on', boxes: false, btnscale: 1, btnalpha: 1, bestOf: 3, vfxIntensity: 'standard' }
  };

  let match = null;
  let rafPortrait = 0;
  let portraitObserver = null;
  const visiblePortraits = new Set(), observedPortraits = new Set();
  let pt = 0;

  // ---------- lưu cài đặt ----------
  function loadSettings() {
    try {
      const raw = localStorage.getItem('ha_settings');
      if (raw) Object.assign(state.settings, JSON.parse(raw));
      const lay = localStorage.getItem('ha_layout');
      if (lay) state.layout = JSON.parse(lay);
      const lo = localStorage.getItem('ha_loadout');
      if (lo) { const o = JSON.parse(lo); if (HA.WEAPONS[o.p1Weapon]) state.p1Weapon = o.p1Weapon; if (HA.WEAPONS[o.p2Weapon]) state.p2Weapon = o.p2Weapon; }
    } catch (e) { /* ignore */ }
  }
  function saveLayout() {
    try { localStorage.setItem('ha_layout', JSON.stringify(state.layout)); } catch (e) { /* ignore */ }
  }
  function applyLayout() {
    $$('.cbtn').forEach(b => {
      const o = state.layout['btn_' + (b.dataset.btn || 'x')] || { dx: 0, dy: 0 };
      b.style.setProperty('--dx', (o.dx || 0) + 'px');
      b.style.setProperty('--dy', (o.dy || 0) + 'px');
    });
    const st = $('#stick');
    if (st) {
      const o = state.layout.stick || { dx: 0, dy: 0 };
      st.style.setProperty('--dx', (o.dx || 0) + 'px');
      st.style.setProperty('--dy', (o.dy || 0) + 'px');
    }
  }
  function saveLoadout() {
    try { localStorage.setItem('ha_loadout', JSON.stringify({ p1Weapon: state.p1Weapon, p2Weapon: state.p2Weapon })); } catch (e) { /* ignore */ }
  }
  function saveSettings() {
    try { localStorage.setItem('ha_settings', JSON.stringify(state.settings)); } catch (e) { /* ignore */ }
  }

  // ---------- chuyển màn ----------
  function show(id) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    if (id !== 'scr-roster') stopPortraits();
    if (id === 'scr-roster') startPortraits();
    if (id === 'scr-map') renderMap();
  }

  // ---------- portrait ----------
  const pFighters = {};
  function portraitFighter(id) {
    if (!pFighters[id]) {
      const f = new HA.Fighter(id, 0, false);
      f.x = 0; f.y = 0; f.state = 'idle';
      pFighters[id] = f;
    }
    return pFighters[id];
  }

  function drawPortrait(canvas, charId, t, scaleMul) {
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 140, h = canvas.clientHeight || 140;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const c = HA.CHARS[charId];
    // quầng sáng nền
    const g = ctx.createRadialGradient(w / 2, h * 0.72, 4, w / 2, h * 0.72, w * 0.62);
    g.addColorStop(0, hexA(c.color, 0.24));
    g.addColorStop(1, hexA(c.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // sàn
    ctx.strokeStyle = hexA(c.color, 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(w * 0.14, h * 0.9); ctx.lineTo(w * 0.86, h * 0.9); ctx.stroke();

    const f = portraitFighter(charId);
    f.animT = t;
    const scale = (h / 158) * (scaleMul || 1) / Math.max(0.95, c.build * 0.95);
    ctx.save();
    ctx.translate(w / 2, h * 0.92);
    ctx.scale(scale, scale);
    f.draw(ctx, 1);
    ctx.restore();
  }

  function hexA(hex, a) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function ensurePortraitObserver() {
    if (!('IntersectionObserver' in window)) return;
    if (!portraitObserver) {
      portraitObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) visiblePortraits.add(entry.target);
          else visiblePortraits.delete(entry.target);
        }
      }, { rootMargin: '80px' });
    }
    $$('.rcard').forEach(card => {
      if (observedPortraits.has(card)) return;
      portraitObserver.observe(card);
      observedPortraits.add(card);
    });
  }
  function startPortraits() {
    stopPortraits();
    let frame = 0;
    const loop = () => {
      if (document.hidden) { rafPortrait = requestAnimationFrame(loop); return; }
      pt += 1 / 60;
      frame++;
      drawPortrait($('#portrait-1'), state.p1, pt, 1.05);
      drawPortrait($('#portrait-2'), state.p2, pt + 1.3, 1.05);
      // chỉ animate thẻ đang nhìn thấy / đang chọn; 20fps để nhẹ trên điện thoại
      if (frame % 3 === 0) {
        ensurePortraitObserver();
        const cards = portraitObserver ? visiblePortraits : new Set($$('.rcard'));
        const drawCard = card => {
          const cv = card.querySelector('canvas');
          if (cv) drawPortrait(cv, card.dataset.char, pt, 0.92);
        };
        cards.forEach(drawCard);
        $$('.rcard.sel1,.rcard.sel2').forEach(drawCard);
      }
      rafPortrait = requestAnimationFrame(loop);
    };
    rafPortrait = requestAnimationFrame(loop);
  }
  function stopPortraits() {
    if (rafPortrait) cancelAnimationFrame(rafPortrait);
    rafPortrait = 0;
    if (portraitObserver) portraitObserver.disconnect();
    portraitObserver = null;
    visiblePortraits.clear();
    observedPortraits.clear();
  }

  // ---------- roster ----------
  function renderRoster() {
    const fl = $('#roster-filter');
    fl.innerHTML = `<button class="fchip ${state.filter === 'all' ? 'on' : ''}" data-filter="all">Tất cả</button>` +
      Object.values(HA.ELEMENTS).map(el =>
        `<button class="fchip ${state.filter === el.id ? 'on' : ''}" data-filter="${el.id}"><i style="background:${el.color}"></i>${el.name}</button>`
      ).join('');
    $$('.fchip', fl).forEach(b => b.addEventListener('click', () => {
      state.filter = b.dataset.filter;
      renderRoster();
      HA.Audio && HA.Audio.sfx('ui');
    }));

    const ids = state.filter === 'all' ? HA.ROSTER : HA.ROSTER.filter(id => HA.CHARS[id].element === state.filter);
    $('#roster-count').textContent = ids.length + '/' + HA.ROSTER.length;
    const grid = $('#roster-grid');
    grid.innerHTML = '';
    ids.forEach(id => {
      const c = HA.CHARS[id];
      const b = document.createElement('button');
      b.className = 'rcard';
      b.dataset.char = id;
      b.title = c.bio;
      b.innerHTML = `<canvas></canvas><b>${c.name}</b><span>${c.title}</span>`;
      b.addEventListener('click', () => pickChar(id));
      grid.appendChild(b);
    });
    renderPanels();
  }

  function pickChar(id) {
    if (state.slot === 0) state.p1 = id; else state.p2 = id;
    HA.Audio && HA.Audio.sfx('select');
    state.slot = state.slot === 0 ? 1 : 0;
    renderPanels();
  }

  function renderPanels() {
    const pairs = [[1, state.p1, 0], [2, state.p2, 1]];
    for (const [n, id, slot] of pairs) {
      const c = HA.CHARS[id];
      $('#pname-' + n).textContent = c.name;
      $('#ptitle-' + n).textContent = c.title;
      const STYLE = { kiem: 'Cân bằng · chém tầm trung', quyen: 'Cận chiến · đấm nặng', dao: 'Rushdown · combo nhanh', cung: 'Zoner · bắn xa', phap: 'Trapper · phép & vùng', liem: 'Tầm xa · quét rộng' };
      const ps = $('#pstyle-' + n);
      if (ps) ps.textContent = (STYLE[c.arch] || '') + ' · ' + (HA.ELEMENTS[c.element] ? HA.ELEMENTS[c.element].name : '');
      $('#panel-' + n).classList.toggle('active', state.slot === slot);
      const st = $('#stats-' + n);
      st.innerHTML = ['atk', 'spd', 'def', 'rng', 'air'].map(k => {
        const labels = { atk: 'ATK', spd: 'SPD', def: 'DEF', rng: 'RNG', air: 'AIR' };
        let bars = '';
        for (let i = 0; i < 5; i++) bars += `<b class="${i < c.stats[k] ? 'on' : ''}"></b>`;
        return `<div class="stat"><span>${labels[k]}</span><i>${bars}</i></div>`;
      }).join('');
      // kit
      let html = '';
      c.skills.forEach((s, i) => {
        let vars = '';
        for (const d of ['n', 'up', 'down', 'fwd']) {
          const m = s.variants[d];
          if (!m) continue;
          vars += `<em title="${m.name}"><b>${d === 'n' ? '·' : d === 'up' ? '↑' : d === 'down' ? '↓' : '→'}</b>${m.name}</em>`;
        }
        html += `<div class="kit-skill"><span>S${i + 1} · ${s.name}</span><div class="kit-vars">${vars}</div></div>`;
      });
      let uv = '';
      for (const d of ['n', 'up', 'down']) {
        const m = c.ult.variants[d];
        if (m) uv += `<em title="${m.name}"><b>${d === 'n' ? '·' : d === 'up' ? '↑' : '↓'}</b>${m.name}</em>`;
      }
      html += `<div class="kit-skill"><span>ULT · ${c.ult.name}</span><div class="kit-vars">${uv}</div></div>`;
      $('#kit-' + n).innerHTML = html + '<button class="kit-more" data-act="movelist" data-slot="' + (n - 1) + '">XEM MOVELIST & FRAME DATA</button>';
      // vũ khí
      const sel = $('#weapon-' + n);
      if (sel) {
        const cur = n === 1 ? state.p1Weapon : state.p2Weapon;
        sel.innerHTML = Object.values(HA.WEAPONS).map(w => `<option value="${w.id}" ${cur === w.id ? 'selected' : ''}>${w.name}</option>`).join('');
        const info = HA.weaponInfo(id, cur);
        const st = HA.finalStats(id, cur);
        const base = HA.finalStats(id, 'none');
        const note = $('#wnote-' + n);
        const diff = (a, b, unit, inv) => {
          const d = b - a;
          if (Math.abs(d) < 0.001) return '';
          const up = inv ? d < 0 : d > 0;
          return `<span class="${up ? 'up' : 'down'}">${d > 0 ? '+' : ''}${unit === '%' ? Math.round(d * 100) + '%' : d.toFixed(0)}</span>`;
        };
        note.innerHTML = `<b>${info.label}</b> · ${info.note}<div class="wstats">` +
          `DMG ${diff(base.dmg, st.dmg, '%')} · TỐC ${diff(base.speed, st.speed, '')} · TẦM ${diff(base.reach, st.reach, '%')} · HP ${diff(base.hp, st.hp, '')}` +
          `</div>`;
      }
    }
    // card highlight
    $$('.rcard').forEach(card => {
      card.classList.toggle('sel1', card.dataset.char === state.p1);
      card.classList.toggle('sel2', card.dataset.char === state.p2);
      let tag = card.querySelector('.tag');
      const isP1 = card.dataset.char === state.p1;
      const isP2 = card.dataset.char === state.p2;
      if (!tag && (isP1 || isP2)) { tag = document.createElement('span'); tag.className = 'tag'; card.appendChild(tag); }
      if (tag) {
        tag.textContent = isP1 && isP2 ? 'P1·P2' : isP1 ? 'P1' : isP2 ? 'P2' : '';
        if (!tag.textContent) tag.remove();
      }
    });
    $('#pick-hint').textContent = state.slot === 0 ? 'đang chọn cho P1' : 'đang chọn cho P2';
    $('#mode-pill').textContent = modeName(state.mode);
  }

  function modeName(m) {
    return m === 'bot' ? 'Đấu với máy' : m === 'local' ? 'Hai người cùng máy' : m === 'demo' ? 'Xem chiêu' : 'Luyện tập';
  }

  // ---------- map ----------
  function renderMap() {
    const grid = $('#map-grid');
    grid.innerHTML = '';
    HA.MAPLIST.forEach(id => {
      const m = HA.MAPS[id];
      const b = document.createElement('button');
      b.className = 'mcard' + (state.map === id ? ' sel' : '');
      b.dataset.map = id;
      b.innerHTML = `<canvas></canvas><div class="mbody"><b>${m.name}</b><small>${m.sub}</small><div class="tags">${m.tags.map(t => `<i>${t}</i>`).join('')}</div></div>`;
      b.addEventListener('click', () => { state.map = id; renderMap(); HA.Audio && HA.Audio.sfx('select'); });
      grid.appendChild(b);
    });
    $$('#map-grid canvas').forEach(cv => drawMapPreview(cv, cv.closest('.mcard').dataset.map));
    $('#map-mode-pill').textContent = modeName(state.mode);
    // seg
    $$('#mode-seg button').forEach(b => b.classList.toggle('on', b.dataset.mode === state.mode));
    $$('#diff-seg button').forEach(b => b.classList.toggle('on', b.dataset.diff === state.difficulty));
    $('#cfg-diff').style.display = state.mode === 'bot' ? '' : 'none';
    // vs preview
    const vp = $('#vs-preview');
    vp.innerHTML = `
      <div class="vs-side"><canvas id="vs-1"></canvas><b>${HA.CHARS[state.p1].name}</b></div>
      <div class="vs">VS</div>
      <div class="vs-side"><canvas id="vs-2"></canvas><b>${HA.CHARS[state.p2].name}</b></div>`;
    drawPortrait($('#vs-1'), state.p1, pt, 0.55);
    drawPortrait($('#vs-2'), state.p2, pt, 0.55);
  }

  function drawMapPreview(canvas, mapId) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 240, h = canvas.clientHeight || 150;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = HA.MAPS[mapId];
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, m.sky[0]); g.addColorStop(0.6, m.sky[1]); g.addColorStop(1, m.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const floor = h * 0.72;
    if (m && m.theme) {
      const A = m.accent;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const bg = ctx.createRadialGradient(w * .5, h * .2, 2, w * .5, h * .2, w * .42);
      bg.addColorStop(0, A + '55'); bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, floor);
      ctx.restore();
      if (m.theme === 'crystal') {
        ctx.fillStyle = 'rgba(10,48,60,.9)';
        for (let i = 0; i < 6; i++) {
          const x = w * (0.08 + i * 0.17);
          ctx.beginPath(); ctx.moveTo(x - 12, floor); ctx.lineTo(x, floor - 44 - (i % 3) * 16);
          ctx.lineTo(x + 12, floor); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = A + '77'; ctx.stroke();
        }
      } else if (m.theme === 'bamboo') {
        ctx.fillStyle = '#dcefdc'; ctx.beginPath(); ctx.arc(w * .73, h * .2, 15, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#10231c';
        for (let i = 0; i < 7; i++) ctx.fillRect(i * (w / 6) - 3, floor - 72 - (i % 3) * 16, 6, 72 + (i % 3) * 16);
      } else if (m.theme === 'ice') {
        ctx.fillStyle = 'rgba(16,38,62,.9)'; ctx.strokeStyle = A + '66';
        for (let i = 0; i < 4; i++) {
          const x = w * (0.12 + i * 0.25);
          ctx.beginPath(); ctx.moveTo(x - 20, floor); ctx.lineTo(x - 20, floor - 56);
          ctx.quadraticCurveTo(x, floor - 96, x + 20, floor - 56); ctx.lineTo(x + 20, floor);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (m.theme === 'neon') {
        ctx.fillStyle = '#080513';
        for (let i = 0; i < 9; i++) {
          const bw = 14 + (i * 7) % 18, bh = 30 + (i * 13) % 60;
          ctx.fillRect(i * (w / 9), floor - bh, bw, bh);
          ctx.fillStyle = i % 2 ? '#ff5ed088' : '#5fc8ff88';
          ctx.fillRect(i * (w / 9) + 2, floor - bh + 8, bw - 4, 2);
          ctx.fillStyle = '#080513';
        }
        ctx.strokeStyle = 'rgba(180,210,255,.5)';
        for (let i = 0; i < 14; i++) { const x = (i * 37) % w, y = (i * 23) % (floor - 10); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 8); ctx.stroke(); }
      } else if (m.theme === 'observatory') {
        ctx.strokeStyle = A + '66';
        for (let r = 20; r <= 70; r += 16) { ctx.beginPath(); ctx.ellipse(w / 2, h * .26, r * 1.8, r * .7, 0, 0, 6.283); ctx.stroke(); }
        ctx.fillStyle = A; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc((i * 53) % w, (i * 31) % (floor - 14), 1.6, 0, 6.283); ctx.fill(); }
      } else {
        ctx.fillStyle = 'rgba(225,235,245,.10)';
        ctx.beginPath(); ctx.ellipse(w * .28, h * .2, 44, 9, 0, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.ellipse(w * .74, h * .3, 34, 7, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#1a2430';
        ctx.fillRect(w * .18, floor - 50, w * .3, 50);
        ctx.fillRect(w * .58, floor - 38, w * .26, 38);
        ctx.strokeStyle = A + '55'; ctx.strokeRect(w * .18, floor - 50, w * .3, 50);
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = A; ctx.globalAlpha = .8; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(w, floor); ctx.stroke();
      ctx.restore();
      if (m.platforms) {
        ctx.fillStyle = 'rgba(24,36,52,.95)';
        for (const pf of m.platforms) {
          const px = w / 2 + pf.x / 8 - pf.w / 16;
          const py = floor + pf.y / 5;
          ctx.fillRect(px, py, pf.w / 8, 4);
          ctx.fillStyle = A; ctx.globalAlpha = .6; ctx.fillRect(px, py, pf.w / 8, 1); ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(24,36,52,.95)';
        }
      }
    } else if (mapId === 'rooftop') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(w * 0.72, h * 0.22, 2, w * 0.72, h * 0.22, 40);
      mg.addColorStop(0, 'rgba(220,240,255,.95)'); mg.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.22, 40, 0, 6.283); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#060b14';
      for (let i = 0; i < 9; i++) {
        const bw = 18 + (i * 7) % 26, bh = 20 + (i * 13) % 50;
        ctx.fillRect(i * (w / 9), floor - bh, bw, bh);
      }
      ctx.strokeStyle = 'rgba(140,200,255,.5)'; ctx.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const x = (i * 47) % w, y = (i * 31) % floor;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 7); ctx.stroke();
      }
    } else if (mapId === 'shrine') {
      ctx.fillStyle = '#120a0c';
      for (let i = 0; i < 3; i++) {
        const gx = w * (0.2 + i * 0.3);
        ctx.fillRect(gx - 3, floor - 70, 6, 70);
        ctx.fillRect(gx - 26, floor - 70, 52, 5);
        ctx.fillRect(gx - 20, floor - 82, 40, 4);
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const lx = w * (0.15 + i * 0.23), ly = floor - 46;
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 22);
        lg.addColorStop(0, 'rgba(255,150,90,.7)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 22, 0, 6.283); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,157,92,.5)';
      for (let i = 0; i < 12; i++) {
        ctx.beginPath(); ctx.ellipse((i * 53) % w, (i * 29) % (floor - 10) + 6, 2.4, 1.2, i, 0, 6.283); ctx.fill();
      }
    } else if (mapId === 'forge') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(w * 0.5, floor - 20, 6, w * 0.5, floor - 20, w * 0.7);
      fg.addColorStop(0, 'rgba(255,110,40,.35)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
      ctx.restore();
      ctx.fillStyle = '#0c0604';
      for (let i = 0; i < 5; i++) ctx.fillRect(w * (0.08 + i * 0.2), floor - 96, 8, 96);
      ctx.fillRect(0, floor - 92, w, 6);
      ctx.fillStyle = 'rgba(255,140,60,.65)';
      for (let i = 0; i < 14; i++) {
        ctx.beginPath(); ctx.arc((i * 37) % w, floor - ((i * 23) % 70), 1.6, 0, 6.283); ctx.fill();
      }
    } else if (mapId === 'storm') {
      ctx.fillStyle = '#070d16';
      ctx.beginPath();
      ctx.moveTo(0, floor);
      for (let x = 0; x <= w; x += 18) ctx.lineTo(x, floor - 18 - Math.abs(Math.sin(x * 0.035)) * 48);
      ctx.lineTo(w, floor); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(190,235,255,.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w*0.62, 4); ctx.lineTo(w*0.58, floor*0.45);
      ctx.lineTo(w*0.63, floor*0.45); ctx.lineTo(w*0.56, floor*0.8); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(150,200,255,.4)'; ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const x = (i*47)%w, y = (i*29)%(floor-10);
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-4,y+9); ctx.stroke();
      }
    } else if (mapId === 'abyss') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ag = ctx.createLinearGradient(0, floor-60, 0, h);
      ag.addColorStop(0, 'rgba(255,70,20,0)'); ag.addColorStop(1, 'rgba(255,120,30,.55)');
      ctx.fillStyle = ag; ctx.fillRect(0, floor-60, w, h-floor+60);
      ctx.restore();
      ctx.fillStyle = '#100604';
      for (let i = 0; i < 6; i++) {
        const px = i * (w/5) - 10;
        ctx.beginPath(); ctx.moveTo(px-24, floor); ctx.lineTo(px, floor-46-(i%2)*22);
        ctx.lineTo(px+22, floor); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,140,60,.7)';
      for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc((i*37)%w, floor-((i*23)%55), 1.5, 0, 6.283); ctx.fill(); }
    } else {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const cx = w * (0.15 + i * 0.24), cy = h * 0.28;
        const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 44);
        rg.addColorStop(0, 'rgba(150,90,255,.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 44, 0, 6.283); ctx.fill();
      }
      ctx.restore();
      for (let i = 0; i < 6; i++) {
        const cx = w * (0.1 + i * 0.16), cy = h * (0.2 + (i % 3) * 0.12);
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(i);
        ctx.fillStyle = 'rgba(176,107,255,.25)';
        ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(6, 0); ctx.lineTo(0, 11); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    // sàn
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(w, floor); ctx.stroke();
    ctx.save(); ctx.globalAlpha = 0.35;
    const lg2 = ctx.createLinearGradient(0, floor, 0, h);
    lg2.addColorStop(0, m.accent); lg2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg2; ctx.fillRect(0, floor, w, h - floor);
    ctx.restore();
    // vignette
    const vg = ctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, 'rgba(0,0,0,.25)'); vg.addColorStop(0.5, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  // ---------- match ----------
  function startMatch() {
    if (match) { match.destroy(); match = null; }
    const c1 = HA.CHARS[state.p1], c2 = HA.CHARS[state.p2];
    document.documentElement.style.setProperty('--c1', c1.color);
    document.documentElement.style.setProperty('--c2', c2.color);
    document.documentElement.style.setProperty('--skill', c1.color);
    const w1 = HA.WEAPONS[state.p1Weapon], w2 = HA.WEAPONS[state.p2Weapon];
    $('#hn1').textContent = c1.name.toUpperCase() + (w1 && w1.id !== 'none' ? ' · ' + w1.name.toUpperCase() : '');
    $('#hn2').textContent = (state.mode === 'local' ? c2.name : 'CPU · ' + c2.name).toUpperCase() + (w2 && w2.id !== 'none' ? ' · ' + w2.name.toUpperCase() : '');
    document.body.classList.toggle('training', state.mode === 'training');
    document.body.classList.toggle('demo', state.mode === 'demo');
    $('#result').classList.remove('show');
    $('#demo-label').textContent = '';
    show('scr-match');
    match = HA.Match.init({
      canvas: $('#game-canvas'),
      p1: state.p1, p2: state.p2, map: state.map,
      p1Weapon: state.p1Weapon, p2Weapon: state.p2Weapon,
      mode: state.mode, difficulty: state.difficulty, bestOf: state.settings.bestOf || 3,
      onHud: onHud, onEnd: onEnd
    });
    match.showBoxes = state.settings.boxes && state.mode === 'training';
    match.infinite = state.mode === 'training';
    drawAvatar($('#ava-1'), state.p1);
    drawAvatar($('#ava-2'), state.p2);
    setTrainButtons();
    showIntro(c1, c2);
  }

  let introTimer = 0;
  function showIntro(c1, c2) {
    const el = $('#intro-card');
    clearTimeout(introTimer);
    $('#intro-name-1').textContent = c1.name;
    $('#intro-name-2').textContent = c2.name;
    $('#intro-title-1').textContent = c1.title;
    $('#intro-title-2').textContent = c2.title;
    $('#intro-name-1').style.color = c1.color;
    $('#intro-name-2').style.color = c2.color;
    $('#intro-side-1').style.color = c1.color;
    $('#intro-side-2').style.color = c2.color;
    drawPortrait($('#intro-portrait-1'), c1.id, 0, 1.0);
    drawPortrait($('#intro-portrait-2'), c2.id, 0, 1.0);
    el.classList.remove('out');
    el.classList.add('show');
    introTimer = setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.classList.remove('show', 'out'), 380);
    }, 2300);
  }

  function drawAvatar(canvas, charId) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 52, h = 52;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const c = HA.CHARS[charId];
    ctx.fillStyle = hexA(c.color, 0.16);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h * 1.02);
    ctx.scale(0.36, 0.36);
    portraitFighter(charId).draw(ctx, 1);
    ctx.restore();
  }


  function moveLine(m, dirLabel) {
    const dmg = m.dmg || 0;
    const proj = m.proj ? ` · đạn ${m.proj.dmg || 0}` : '';
    const extra = [];
    if (m.launcher) extra.push('nây');
    if (m.knockdown) extra.push('hất đất');
    if (m.armor) extra.push('giáp');
    if (m.invuln) extra.push('bất tử');
    if (m.unblockable) extra.push('không đỡ được');
    if (m.lifesteal) extra.push('hút máu ' + Math.round(m.lifesteal * 100) + '%');
    if (m.burn) extra.push('thiêu đốt');
    if (m.slow) extra.push('làm chậm');
    if (m.heal) extra.push('hồi ' + m.heal);
    if (m.aoe) extra.push('vùng');
    return `<div class="ml-row"><b>${dirLabel}</b><span class="ml-d">${m.name}${proj}</span>` +
      `<span class="ml-f"><i>${m.startup}/${m.active}/${m.recovery}</i>f · ${dmg}${m.cost ? ' · <u>' + m.cost + 'NL</u>' : ''}${extra.length ? ' · ' + extra.join(', ') : ''}</span></div>`;
  }

  function buildMovelist(slot) {
    const id = slot === 1 ? state.p2 : state.p1;
    const c = HA.CHARS[id];
    if (!c) return;
    const DIRS = { n: '·', up: '↑', down: '↓', fwd: '→' };
    let html = `<div class="ml-group"><h4>${c.name} · ${c.title}</h4>`;
    html += `<p class="ml-desc">${c.bio || ''}</p>`;
    html += `<p class="ml-desc">Vai trò: <b>${c.role || '—'}</b>${c.sig ? ' · ' + c.sig : ''}</p></div>`;
    c.skills.forEach((sk, i) => {
      html += `<div class="ml-group"><h4>S${i + 1} · ${sk.name}${sk.cd ? ' (hồi ' + sk.cd + 's)' : ''}</h4>`;
      for (const d of ['n', 'up', 'down', 'fwd']) {
        const m = sk.variants[d]; if (!m) continue;
        html += moveLine(m, DIRS[d]);
      }
      html += '</div>';
    });
    html += `<div class="ml-group"><h4>ULT · ${c.ult.name} (${c.ult.cost} NL)</h4>`;
    for (const d of ['n', 'up', 'down']) {
      const m = c.ult.variants[d]; if (!m) continue;
      html += moveLine(m, DIRS[d]);
    }
    html += '</div>';
    $('#movelist-body').innerHTML = html;
    openModal('modal-movelist');
  }

  function onHud(e) {
    if (e.type === 'demo') { $('#demo-label').textContent = e.name; return; }
    if (e.type === 'announce') { announce(e.text); return; }
    if (e.type === 'round') {
      $('#phase-label').textContent = 'ROUND ' + e.round;
      if (e.bestOf) $('#bo-label').textContent = 'BEST OF ' + e.bestOf;
      for (let i = 0; i < 2; i++) {
        const box = $('#pips-' + (i + 1));
        if (!box) continue;
        const need = Math.ceil((e.bestOf || 3) / 2);
        box.innerHTML = Array.from({ length: need }, (_, k) => `<i class="${(e.wins[i] || 0) > k ? 'on' : ''}"></i>`).join('');
      }
      return;
    }
    if (e.type !== 'tick') return;
    $('#timer').textContent = e.timer;
    updateSide(0, e.p[0]);
    updateSide(1, e.p[1]);
    if (e.training) {
      const t = e.training;
      const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
      set('#fp-move', t.move); set('#fp-type', t.type);
      set('#fp-frame', t.frame);
      const ph = $('#fp-phase'); if (ph) { ph.textContent = t.phase; ph.dataset.p = t.phase; }
      set('#fp-sar', t.startup + '/' + t.active + '/' + t.recovery);
      set('#fp-dmg', t.dmg); set('#fp-reach', t.reach);
      set('#fp-hs', t.hitstun + 'f'); set('#fp-bs', t.blockstun + 'f');
      set('#fp-cost', t.cost + (t.cd ? ' · hồi ' + t.cd + 's' : ''));
      const h = $('#fp-hist'); if (h) h.textContent = t.history || '·';
    }
    if (e.round) $('#phase-label').textContent = 'ROUND ' + e.round;
  }

  const lastLbl = ['', '', '', ''];
  function updateSide(i, d) {
    const n = i + 1;
    const hp = $('#hp' + n), en = $('#en' + n), hpd = $('#hpd-' + n);
    if (hp) hp.style.width = (d.hp * 100).toFixed(1) + '%';
    if (hpd) hpd.style.width = (d.hp * 100).toFixed(1) + '%';
    if (en) en.style.width = (d.en * 100).toFixed(1) + '%';
    const cb = $('#combo-' + n);
    if (cb) {
      cb.classList.toggle('show', d.combo > 1);
      if (d.combo > 1) cb.querySelector('b').textContent = d.combo;
    }
    if (i === 0) {
      const sb = $('#string-bar');
      if (sb) {
        sb.classList.toggle('show', d.stringStep > 0);
        $$('#string-bar i').forEach((el, k) => el.classList.toggle('on', k < d.stringStep));
        $('#string-num').textContent = d.stringStep + '/6';
      }
    }
    if (i !== 0) return;
    const btns = [$('.cbtn.skill[data-btn="s1"]'), $('.cbtn.skill[data-btn="s2"]'), $('.cbtn.skill[data-btn="s3"]'), $('.cbtn.ult'), $('.cbtn.combo')];
    const cds = [d.cds.s1, d.cds.s2, d.cds.s3, d.cds.ult, d.cds.combo || 0];
    for (let k = 0; k < 5; k++) {
      const b = btns[k];
      if (!b) continue;
      const cd = cds[k];
      const max = k === 0 ? 1.0 : k === 1 ? d.cds.max[1] + 1.2 : k === 2 ? d.cds.max[2] + 1.2 : k === 3 ? 1.4 : 8.5;
      if (cd > 0.08) {
        b.classList.add('cooling');
        b.style.setProperty('--cd', Math.min(100, (cd / max) * 100).toFixed(1) + '%');
        let t = b.querySelector('.cdtxt');
        if (!t) { t = document.createElement('span'); t.className = 'cdtxt'; b.appendChild(t); }
        t.textContent = cd > 1 ? Math.ceil(cd) : cd.toFixed(1);
      } else {
        b.classList.remove('cooling');
        const t = b.querySelector('.cdtxt'); if (t) t.remove();
      }
      if (k === 3) b.classList.toggle('ready', d.cds.ready);
      if (k === 4) b.classList.toggle('ready', d.cds.ready && d.cds.combo <= 0);
      const lbl = b.querySelector('.lbl');
      if (lbl && k < 4) {
        const txt = (d.labels[k] ? d.labels[k].name : '');
        if (lastLbl[k] !== txt) { lbl.textContent = txt; lastLbl[k] = txt; }
      }
    }
  }

  let annTimer = 0;
  function announce(text) {
    const el = $('#announce');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(annTimer);
    annTimer = setTimeout(() => el.classList.remove('show'), 1150);
  }

  function onEnd(res) {
    const winName = res.winner === 0
      ? (state.mode === 'local' ? HA.CHARS[state.p1].name : 'BẠN')
      : (state.mode === 'local' ? HA.CHARS[state.p2].name : 'MÁY');
    $('#result-title').textContent = winName + ' THẮNG';
    $('#result-kicker').textContent = state.mode === 'training'
      ? 'KẾT THÚC LUYỆN TẬP'
      : (res.wins ? 'TỈ SỐ HIỆP ' + res.wins[0] + ' – ' + res.wins[1] + ' · BEST OF ' + res.bestOf : 'KẾT THÚC TRẬN');
    const [a, b] = res.stats;
    const rows = [
      ['Sát thương', a.dmg, b.dmg],
      ['Combo dài nhất', a.combo, b.combo],
      ['Máu còn lại', Math.max(0, a.hp), Math.max(0, b.hp)]
    ];
    $('#result-stats').innerHTML = rows.map(r =>
      `<div class="rs-row"><b>${r[1]}</b><span class="mid">${r[0].toUpperCase()}</span><b>${r[2]}</b></div>`
    ).join('') + `<div class="rs-row"><b>${res.time}s</b><span class="mid">THỜI GIAN</span><b></b></div>`;
    setTimeout(() => $('#result').classList.add('show'), 500);
  }

  // ---------- điều khiển cảm ứng ----------
  function bindLayoutDrag() {
    const targets = $$('.cbtn').concat($('#stick') ? [$('#stick')] : []);
    targets.forEach(el => {
      let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0, key = '';
      el.addEventListener('pointerdown', e => {
        if (!document.body.classList.contains('layout-edit')) return;
        dragging = true; sx = e.clientX; sy = e.clientY;
        const cs = getComputedStyle(el);
        ox = parseFloat(cs.getPropertyValue('--dx')) || 0;
        oy = parseFloat(cs.getPropertyValue('--dy')) || 0;
        key = el.id === 'stick' ? 'stick' : 'btn_' + (el.dataset.btn || 'x');
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        e.preventDefault(); e.stopImmediatePropagation();
      });
      el.addEventListener('pointermove', e => {
        if (!dragging) return;
        const ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
        const dx = ox + (e.clientX - sx) / ui;
        const dy = oy + (e.clientY - sy) / ui;
        el.style.setProperty('--dx', dx + 'px');
        el.style.setProperty('--dy', dy + 'px');
        e.preventDefault(); e.stopImmediatePropagation();
      });
      const end = e => {
        if (!dragging) return;
        dragging = false;
        state.layout[key] = {
          dx: parseFloat(el.style.getPropertyValue('--dx')) || 0,
          dy: parseFloat(el.style.getPropertyValue('--dy')) || 0
        };
        saveLayout();
        e.stopImmediatePropagation();
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    });
  }

  function bindControls() {
    const stick = $('#stick'), knob = $('#stick-knob');
    let sid = null;
    const move = (e) => {
      if (!match) return;
      const r = stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const max = r.width * 0.33;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      knob.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
      const nx = dx / max, ny = dy / max;
      match.stick.x = Math.abs(nx) > 0.3 ? nx : 0;
      match.stick.y = Math.abs(ny) > 0.3 ? ny : 0;
      match.stick.active = true;
    };
    stick.addEventListener('pointerdown', e => {
      if (document.body.classList.contains('layout-edit')) return;
      sid = e.pointerId; stick.setPointerCapture(sid); move(e); e.preventDefault();
    });
    stick.addEventListener('pointermove', e => { if (e.pointerId === sid) { move(e); e.preventDefault(); } });
    const end = e => {
      if (sid !== null && e.pointerId !== sid) return;
      sid = null;
      knob.style.transform = 'translate(0,0)';
      if (match) { match.stick.x = 0; match.stick.y = 0; match.stick.active = false; }
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    stick.addEventListener('pointerleave', e => { if (sid !== null) end(e); });

    const rippleAt = (btn, e) => {
      const r = document.createElement('span');
      r.className = 'ripple';
      const b = btn.getBoundingClientRect();
      const cx = e.clientX === undefined ? b.left + b.width / 2 : e.clientX;
      const cy = e.clientY === undefined ? b.top + b.height / 2 : e.clientY;
      r.style.left = (cx - b.left) + 'px';
      r.style.top = (cy - b.top) + 'px';
      const ring = document.createElement('span');
      ring.className = 'press-ring';
      ring.style.left = r.style.left;
      ring.style.top = r.style.top;
      btn.appendChild(r); btn.appendChild(ring);
      btn.classList.add('pressed');
      setTimeout(() => { r.remove(); ring.remove(); btn.classList.remove('pressed'); }, 520);
    };
    $$('.cbtn').forEach(btn => {
      const act = btn.dataset.btn;
      const down = e => {
        if (document.body.classList.contains('layout-edit')) return;
        e.preventDefault();
        btn.classList.add('on');
        rippleAt(btn, e);
        if (!match) {
          if (HA.Online && HA.Online.connected && HA.Online.press) HA.Online.press(act);
          return;
        }
        if (act === 'block') match.held.block = true;
        else match.press(0, act === 's1' ? 's1' : act === 's2' ? 's2' : act === 's3' ? 's3' : act, match.dirFromStick(0));
      };
      const up = e => {
        btn.classList.remove('on');
        if (match && act === 'block') match.held.block = false;
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    });
  }

  // ---------- cài đặt ----------
  function applySettings() {
    HA.settings = state.settings;
    const s = state.settings;
    HA.Audio.setVol('music', s.music);
    HA.Audio.setVol('sfx', s.sfx);
    HA.FX.setQuality(s.quality === 'low' ? 0.45 : s.quality === 'med' ? 0.72 : 1);
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const hide = s.touch === 'off' || (s.touch === 'auto' && !coarse);
    document.body.classList.toggle('hide-controls', hide);
    document.body.classList.toggle('touchui', !hide);
    $$('#set-quality button').forEach(b => b.classList.toggle('on', b.dataset.q === s.quality));
    $$('#set-touch button').forEach(b => b.classList.toggle('on', b.dataset.touch === s.touch));
    $$('#set-boxes button').forEach(b => b.classList.toggle('on', (b.dataset.boxes === '1') === !!s.boxes));
    $('#set-music').value = s.music;
    $('#set-sfx').value = s.sfx;
    $$('#set-bestof button').forEach(b => b.classList.toggle('on', +b.dataset.bo === (s.bestOf || 3)));
    $$('#set-vfx-intensity button').forEach(b => b.classList.toggle('on', b.dataset.vi === (s.vfxIntensity || 'standard')));
    $('#set-btnscale').value = s.btnscale;
    $('#set-btnalpha').value = s.btnalpha;
    document.documentElement.style.setProperty('--btnscale', s.btnscale);
    document.documentElement.style.setProperty('--btnalpha', s.btnalpha);
    if (match) match.showBoxes = !!s.boxes && state.mode === 'training';
    saveSettings();
  }

  function bindSettings() {
    $('#set-music').addEventListener('input', e => { state.settings.music = +e.target.value; applySettings(); });
    $('#set-sfx').addEventListener('input', e => { state.settings.sfx = +e.target.value; applySettings(); });
    $('#set-btnscale').addEventListener('input', e => { state.settings.btnscale = +e.target.value; applySettings(); });
    $('#set-btnalpha').addEventListener('input', e => { state.settings.btnalpha = +e.target.value; applySettings(); });
    $$('#set-quality button').forEach(b => b.addEventListener('click', () => { state.settings.quality = b.dataset.q; applySettings(); }));
    $$('#set-vfx-intensity button').forEach(b => b.addEventListener('click', () => {
      state.settings.vfxIntensity = b.dataset.vi;
      applySettings(); saveSettings();
    }));
    $$('#set-bestof button').forEach(b => b.addEventListener('click', () => {
      state.settings.bestOf = +b.dataset.bo;
      applySettings(); saveSettings();
    }));
    $$('#set-touch button').forEach(b => b.addEventListener('click', () => { state.settings.touch = b.dataset.touch; applySettings(); }));
    $$('#set-boxes button').forEach(b => b.addEventListener('click', () => { state.settings.boxes = b.dataset.boxes === '1'; applySettings(); }));
  }

  function openModal(id) { $('#' + id).classList.add('show'); }
  function closeModals() { $$('.modal').forEach(m => m.classList.remove('show')); }

  // ---------- actions ----------
  function action(act, el) {
    switch (act) {
      case 'board':
        if (HA.Minigames) HA.Minigames.close();
        if (HA.BoardUI) HA.BoardUI.open(el && el.dataset ? el.dataset.game : '');
        show('scr-board'); break;
      case 'minigame':
        if (HA.BoardUI) HA.BoardUI.close();
        if (HA.Minigames) HA.Minigames.open(el && el.dataset ? el.dataset.mini : '');
        break;
      case 'quick': state.mode = 'bot'; show('scr-roster'); break;
      case 'training': state.mode = 'training'; show('scr-roster'); break;
      case 'demo': state.mode = 'demo'; startMatch(); break;
      case 'random-pick': {
        const pool = state.filter === 'all' ? HA.ROSTER : HA.ROSTER.filter(id => HA.CHARS[id].element === state.filter);
        const id = pool[Math.floor(Math.random() * pool.length)];
        if (id) pickChar(id);
        break;
      }
      case 'local': state.mode = 'local'; show('scr-roster'); break;
      case 'back-home':
        if (document.body.classList.contains('online-match') && HA.Online) {
          if (!HA.Online.quitMatch()) return;
        } else if (HA.Online) {
          HA.Online.close();
        }
        if (HA.Minigames) HA.Minigames.close();
        if (HA.BoardUI) HA.BoardUI.close();
        if (match) { match.destroy(); match = null; }
        $('#result').classList.remove('show');
        document.body.classList.remove('training');
        document.body.classList.remove('demo');
        document.body.classList.remove('layout-edit');
        if (match) match.paused = false;
        show('scr-home'); break;
      case 'back-roster':
        $('#result').classList.remove('show');
        if (match) { match.destroy(); match = null; }
        document.body.classList.remove('training');
        document.body.classList.remove('demo');
        document.body.classList.remove('layout-edit');
        if (match) match.paused = false;
        show('scr-roster'); break;
      case 'to-map': show('scr-map'); break;
      case 'start': startMatch(); break;
      case 'rematch': startMatch(); break;
      case 'settings': openModal('modal-settings'); break;
      case 'howto': openModal('modal-howto'); break;
      case 'online': if (HA.Online) HA.Online.open(); else openModal('modal-online'); break;
      case 'open-online':
        closeModals();
        if (HA.Online) HA.Online.open(); else openModal('modal-online');
        break;
      case 'close-modal': closeModals(); break;
      case 'vfx-lab': if (HA.VFXLab) HA.VFXLab.open(); break;
      case 'movelist': buildMovelist(+(el && el.dataset ? el.dataset.slot : 0) || 0); break;
      case 'layout-edit':
        document.body.classList.toggle('layout-edit');
        closeModals();
        break;
      case 'layout-done':
        document.body.classList.remove('layout-edit');
        saveLayout();
        break;
      case 'layout-reset':
        state.layout = {};
        applyLayout();
        saveLayout();
        break;
      case 'pause': if (match) match.paused = !match.paused; break;
      case 'boxes':
        if (match) { match.showBoxes = !match.showBoxes; state.settings.boxes = match.showBoxes; applySettings(); }
        break;
      case 'reset': if (match) match.resetPositions(); break;
      case 'fullenergy':
        if (match) { match.infinite = !match.infinite; setTrainButtons(); }
        break;
      case 'infcd':
        if (match) { match.infiniteCd = !match.infiniteCd; setTrainButtons(); }
        break;
      case 'dummyguard':
        if (match) { match.dummyGuard = !match.dummyGuard; setTrainButtons(); }
        break;
      case 'heal': if (match) match.healAll(); break;
      case 'push': if (match) match.pushDummy(); break;
      default: break;
    }
  }

  function setTrainButtons() {
    $$('.train-bar button').forEach(b => {
      if (b.dataset.act === 'fullenergy') b.classList.toggle('on', !!(match && match.infinite));
      if (b.dataset.act === 'boxes') b.classList.toggle('on', !!(match && match.showBoxes));
      if (b.dataset.act === 'infcd') b.classList.toggle('on', !!(match && match.infiniteCd));
      if (b.dataset.act === 'dummyguard') b.classList.toggle('on', !!(match && match.dummyGuard));
    });
  }

  // ---------- init ----------
  function updateUIScale() {
    const W = window.innerWidth, H = window.innerHeight;
    const ui = Math.max(0.5, Math.min(1, (W - 12) / 430, (H - 60) / 520));
    document.documentElement.style.setProperty('--ui', ui.toFixed(3));
  }

  function init() {
    loadSettings();
    renderRoster();
    renderMap();
    applySettings();
    updateUIScale();
    window.addEventListener('resize', updateUIScale);

    // hero chips
    $('#hero-chars').innerHTML = HA.ROSTER.map(id => {
      const c = HA.CHARS[id];
      return `<span class="hero-chip"><i style="background:${c.color};box-shadow:0 0 8px ${c.color}"></i>${c.name}</span>`;
    }).join('');

    // nav
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-act]');
      if (!t) return;
      const act = t.dataset.act;
      if (act === 'close-modal') { closeModals(); return; }
      if (act === 'movelist') { action(act, t); return; }
      if (['settings', 'howto', 'online'].includes(act)) {
        if (t.closest('.screen') || t.classList.contains('icon-btn')) { action(act); return; }
      }
      action(act, t);
    });

    // panel slot
    $$('.panel').forEach(p => p.addEventListener('click', () => {
      state.slot = +p.dataset.slot;
      renderPanels();
    }));

    // seg
    document.addEventListener('change', e => {
      if (e.target.id === 'weapon-1') { state.p1Weapon = e.target.value; saveLoadout(); renderPanels(); }
      if (e.target.id === 'weapon-2') { state.p2Weapon = e.target.value; saveLoadout(); renderPanels(); }
    });
    $$('#diff-seg button').forEach(b => b.addEventListener('click', () => { state.difficulty = b.dataset.diff; renderMap(); }));
    $$('#mode-seg button').forEach(b => b.addEventListener('click', () => { state.mode = b.dataset.mode; renderMap(); renderPanels(); }));

    bindLayoutDrag();
    bindControls();
    bindSettings();
    applyLayout();

    // audio cần gesture đầu tiên
    const kick = () => {
      HA.Audio.init();
      HA.Audio.resume();
      HA.Audio.setVol('music', state.settings.music);
      HA.Audio.setVol('sfx', state.settings.sfx);
      if (state.settings.music > 0) HA.Audio.startMusic();
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && match) match.paused = true;
    });

    // cho phép ép hiện nút cảm ứng khi test: ?touch=1
    if (new URLSearchParams(location.search).get('touch') === '1') {
      state.settings.touch = 'on'; applySettings();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.HA.App = { state, startMatch, show };
})();
