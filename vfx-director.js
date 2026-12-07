/* Hustle Arena — vfx-director.js
 * Một cửa vào duy nhất cho mọi hiệu ứng hình ảnh. Combat chỉ gửi event đã xác nhận;
 * director quyết định hệ nào vẽ, cỡ nào, có được phép spawn hay không.
 * Không làm thay đổi damage/hitbox/cooldown/energy — gameplay vẫn authoritative.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const seen = new Set();
  let seq = 0;

  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function quality() {
    const q = HA.FX && HA.FX.quality;
    if (q === 'low' || (typeof q === 'number' && q <= 0.45)) return 'low';
    if (q === 'med' || (typeof q === 'number' && q <= 0.72)) return 'med';
    return 'high';
  }
  function intensity() {
    return (HA.settings && HA.settings.vfxIntensity) || 'standard';
  }
  function budget() {
    const q = quality(), i = intensity();
    if (q === 'low' || i === 'reduced') return { pfx: 4, parts: 0.45, shake: 0.5, extra: false };
    if (q === 'med') return { pfx: 10, parts: 0.75, shake: 0.8, extra: true };
    return { pfx: 18, parts: 1, shake: 1, extra: i !== 'reduced' };
  }

  function fx() { return HA.FX; }
  function pfx() { return HA.PixelFX && HA.PixelFX.ready ? HA.PFX : null; }

  function emit(e) {
    if (!e || !fx()) return false;
    const id = e.eventId || ++seq;
    if (seen.has(id)) return false;
    seen.add(id);
    if (seen.size > 400) seen.clear();

    const b = budget();
    const P = pfx();
    const r = rng(e.seed || (id * 2654435761));
    const sev = e.severity || 'light';
    const flip = (e.facing || 1) < 0;
    const x = e.x || 0, y = e.y || 0;
    const col = e.color || '#ffffff';
    const el = e.element || 'loi';
    const jx = (r() - 0.5) * 24;
    const jy = -20 - r() * 16;

    switch (e.type) {
      case 'hit': {
        if (!e.confirmed) return false;
        const dmg = e.dmg || 20;
        // Một effect chính. Light = custom spark; medium/heavy = Pixelfx impact.
        if (sev === 'light') {
          // đánh nhẹ: vài tia ngắn, không flash, không ring dày
          const n = Math.max(3, Math.round(5 * b.parts));
          for (let i = 0; i < n; i++) {
            fx().spark(x, y, (r() - 0.5) * 280, (r() - 0.5) * 260 - 40,
              col, 0.10 + r() * 0.12, 1.2 + r() * 1.6, 'spark');
          }
          fx().ring(x, y, 4, 26, col, 0.14, 2);
        } else if (P && (sev === 'heavy' || sev === 'ultimate' || dmg >= 60) && P.count < b.pfx) {
          P.hit(x, y, dmg, flip);
        } else {
          fx().hit(x, y, col, Math.min(150, dmg) * b.parts, e.facing || 1);
        }
        // Chỉ một lớp phụ nguyên tố cho đòn từ medium trở lên.
        if (b.extra && (sev === 'medium' || sev === 'heavy' || sev === 'ultimate')) {
          fx().elementBurst(x, y, el, col);
        }
        // Chỉ finisher mới được X-slash + reticle.
        if (e.finisher && b.extra) {
          fx().xslash(x, y, 42 + dmg * 0.22, col, 0.28);
          if (e.targetY !== undefined) fx().reticle(x, e.targetY, col, 0.4);
        }
        if (e.comboStep >= 4 && b.extra) fx().slash(x, y, flip ? Math.PI - 0.3 : 0.3, 62 + e.comboStep * 8, col, 18, 0.24, 2);
        if (e.showNumber !== false) {
          fx().text(x + jx, y + jy, Math.round(dmg), dmg > 60 ? '#ffd75e' : '#ffffff', dmg > 60 ? 28 : 22);
        }
        if (e.launch && b.extra) fx().ring(x, y, 8, 74, col, 0.26, 4);
        break;
      }
      case 'block': {
        fx().blockHit(x, y, col);
        if (P && P.count < b.pfx) P.block(x, y, flip);
        fx().shake(2 * b.shake);
        break;
      }
      case 'parry': {
        fx().parry(x, y);
        if (P && P.count < b.pfx) P.parry(x, y, flip);
        fx().text(x, y - 120, 'PARRY!', '#ffffff', 26, -70);
        break;
      }
      case 'cast': {
        // wind-up: chỉ một vòng nhỏ, không gọi effect lớn.
        fx().ring(x, y, 6, 34, col, 0.22, 3);
        if (e.ultimate && P && P.count < b.pfx) {
          P.spawn('impacts/hit-spark', x, y, { flip, scale: 0.75, layer: 'back' });
        }
        break;
      }
      case 'release': {
        // vệt ra đòn, không phải impact.
        if (e.melee) {
          fx().slash(x, y, e.angle || 0, e.reach || 70, col, e.heavy ? 22 : 15, 0.26, e.heavy ? 2.4 : 1.9);
        }
        break;
      }
      case 'landing': {
        if (!b.extra) break;
        fx().dust(x, y, 0, Math.min(10, Math.round((e.impact || 300) / 130)));
        break;
      }
      case 'ko': {
        fx().flash(0.18, '#ffffff');
        fx().shake(12 * b.shake);
        if (P && P.count < b.pfx) P.spawn('impacts/ground-slam', x, y, { flip, scale: 1.3 });
        break;
      }
      default: break;
    }

    if (e.shake) fx().shake(Math.min(18, e.shake) * b.shake);
    if (e.hitstop) return e.hitstop;
    return true;
  }

  HA.VFX = {
    emit,
    get seen() { return seen.size; },
    reset() { seen.clear(); seq = 0; },
    quality: () => quality(),
    intensity: () => intensity(),
    budget
  };
})();
