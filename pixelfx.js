/* Hustle Arena — pixelfx.js
 * Adapter mỏng giữa game (HA.FX) và thư viện Pixelfx (HA.PixelFX).
 * Không thay HA.FX: chỉ thêm lớp hiệu ứng pixel-art cho va chạm nặng, ULT, block, parry.
 * Nếu bundle thiếu hoặc lỗi, mọi hàm ở đây thành no-op và game vẫn chạy.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const P = HA.PixelFX;
  const MAX = 18;
  const q = new URLSearchParams(location.search);
  const enabled = !!(P && P.registry) && q.get('pfx') !== '0';

  const active = [];
  let spawned = 0;

  function qualityOk() {
    const k = (HA.FX && HA.FX.quality) || 1;
    return k > 0.45;
  }

  function spawn(id, x, y, o) {
    if (!enabled || !qualityOk()) return null;
    const mod = P.registry[id];
    if (!mod) return null;
    if (active.length >= MAX) {
      const old = active.shift();
      if (old && old.fx.stop) old.fx.stop();
    }
    o = o || {};
    const meta = mod.meta;
    const w = meta.size[0], h = meta.size[1];
    let fx;
    try {
      fx = P.createFx(mod, Object.assign({
        x: meta.origin[0], y: meta.origin[1],
        flip: !!o.flip, angle: o.angle || 0, seed: (Math.random() * 9999) | 0,
        light: o.light == null ? 1 : o.light
      }, o.options || {}));
    } catch (e) { return null; }
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const cctx = canvas.getContext('2d');
    const frame = P.createFrame(w, h);
    const img = cctx.createImageData(w, h);
    const inst = {
      id, fx, canvas, cctx, frame, img,
      x, y, ox: meta.origin[0], oy: meta.origin[1], w, h,
      scale: o.scale || 1, layer: o.layer || 'front', t: 0
    };
    active.push(inst);
    spawned++;
    return inst;
  }

  function update(dt) {
    if (!enabled) return;
    for (let i = active.length - 1; i >= 0; i--) {
      const a = active[i];
      a.t += dt;
      try {
        a.fx.update(dt);
        if (a.fx.done()) { active.splice(i, 1); continue; }
        P.clearFrame(a.frame);
        a.fx.draw(a.frame, 'back');
        a.fx.draw(a.frame, 'front');
        P.composite(a.frame, a.img.data, null);
        a.cctx.putImageData(a.img, 0, 0);
      } catch (e) {
        active.splice(i, 1);
      }
    }
  }

  function draw(ctx, layer) {
    if (!enabled) return;
    for (const a of active) {
      if (a.layer !== layer) continue;
      const s = a.scale;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      ctx.drawImage(a.canvas, a.x - a.ox * s, a.y - a.oy * s, a.w * s, a.h * s);
      ctx.restore();
    }
  }

  // ---- bảng chọn hiệu ứng theo ngữ cảnh ----
  const ELEM_FX = {
    loi: 'lightning/lightning-strike',
    hoa: 'fire/flame-pillar',
    bang: 'ice/frost-nova',
    phong: 'melee/heavy-cleave',
    huyet: 'shadow/black-hole',
    quang: 'holy/smite',
    tho: 'nature/earth-spike',
    thuy: 'water/geyser',
    anh: 'shadow/black-hole',
    hukhong: 'arcane/arcane-orb',
    moc: 'nature/earth-spike',
    kim: 'impacts/ground-slam'
  };

  HA.PFX = {
    get ready() { return enabled; },
    get count() { return active.length; },
    get spawned() { return spawned; },
    ids: () => (enabled ? Object.keys(P.registry) : []),
    clear() { active.length = 0; },
    spawn,
    update,
    draw,
    hit(x, y, dmg, flip) {
      if (dmg >= 62) spawn('impacts/crit-hit', x, y, { flip, scale: 1.35, layer: 'front' });
      else if (dmg >= 34) spawn('impacts/blunt-hit', x, y, { flip, scale: 1.15, layer: 'front' });
    },
    block(x, y, flip) { spawn('impacts/shield-block', x, y, { flip, scale: 1.2 }); },
    parry(x, y, flip) { spawn('impacts/parry', x, y, { flip, scale: 1.3 }); },
    ultimate(x, y, element, flip) {
      const id = ELEM_FX[element];
      if (id) spawn(id, x, y, { flip, scale: 1.8, layer: 'front', light: 1.1 });
    },
    projectile(x, y, element, flip) {
      const id = ELEM_FX[element];
      if (id) spawn(id, x, y, { flip, scale: 0.7, layer: 'back', light: 0.9 });
    }
  };
})();
