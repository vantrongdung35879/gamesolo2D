/* Hustle Arena — vfx.js
 * Hệ hạt + hiệu ứng ánh sáng. Mọi thứ cập nhật theo fixed timestep,
 * random có seed để replay/tái lập giống nhau.
 */
(function () {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const FX = {
    parts: [], rings: [], arcs: [], bolts: [], texts: [], ghosts: [], ambient: [], xs: [], reticles: [], shocks: [],
    shakeAmp: 0, shakeT: 0, flashA: 0, flashColor: '#ffffff', flashDecay: 4,
    quality: 1, motion: 1, rng: mulberry32(1337), seed: 1337, t: 0,
    maxParts: 900,

    reset(seed) {
      this.parts.length = 0; this.rings.length = 0; this.arcs.length = 0;
      this.bolts.length = 0; this.texts.length = 0; this.ghosts.length = 0;
      this.ambient.length = 0;
      this.xs.length = 0; this.reticles.length = 0; this.shocks.length = 0;
      this.shakeAmp = 0; this.shakeT = 0; this.flashA = 0; this.t = 0;
      this.seed = seed || 1337;
      this.rng = mulberry32(this.seed);
    },
    setQuality(q) {
      this.quality = q;
      this.maxParts = Math.round(900 * q);
    },
    rand(a, b) { return a + this.rng() * (b - a); },

    // ---------- spawn helpers ----------
    addPart(p) {
      if (this.parts.length >= this.maxParts) {
        // thay thế hạt cũ nhất để không phình bộ nhớ
        this.parts.shift();
      }
      p.max = p.life;
      this.parts.push(p);
    },

    spark(x, y, vx, vy, color, life, size, kind) {
      this.addPart({ x, y, vx, vy, color, life, size: size || 2, kind: kind || 'spark', grav: kind === 'smoke' ? -30 : 620, drag: kind === 'smoke' ? 0.94 : 0.985, rot: 0, vr: 0 });
    },

    hit(x, y, color, power, dirX) {
      const q = this.quality, n = Math.round((14 + power * 2.2) * q);
      for (let i = 0; i < n; i++) {
        const a = this.rand(0, Math.PI * 2), sp = this.rand(120, 520 + power * 30);
        this.spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 50, color, this.rand(0.14, 0.4), this.rand(1.4, 3.8), 'spark');
      }
      // lõi sáng bùng ra
      this.parts.push({
        x, y, vx: 0, vy: 0, color: '#ffffff', life: 0.13, max: 0.13,
        size: 22 + power * 0.55, kind: 'flash', grav: 0, drag: 1, rot: 0, vr: 0
      });
      for (let i = 0; i < Math.round(5 * q); i++) {
        this.spark(x, y, this.rand(-80, 80) + (dirX || 0) * 120, this.rand(-190, -50), color, this.rand(0.3, 0.7), this.rand(5, 11), 'smoke');
      }
      // mảnh vỡ nảy trên sàn
      for (let i = 0; i < Math.round(6 * q); i++) {
        this.addPart({ x, y, vx: this.rand(-280, 280), vy: this.rand(-360, -80), color: this.rand(0, 1) > 0.5 ? color : '#e9f2ff', life: this.rand(0.5, 0.95), size: this.rand(2, 4.5), kind: 'shard', grav: 1250, drag: 0.995, bounce: true, rot: this.rand(0, 6.28), vr: this.rand(-9, 9) });
      }
      this.ring(x, y, 8, 44 + power * 1.5, color, 0.3, 7);
      this.ring(x, y, 2, 26 + power * 0.9, '#ffffff', 0.18, 3);
      this.flash(Math.min(0.22, 0.06 + power * 0.005), color);
      this.shake(3.5 + power * 0.3);
    },

    blockHit(x, y, color) {
      for (let i = 0; i < 8; i++) {
        const a = this.rand(-Math.PI, 0), sp = this.rand(80, 260);
        this.spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp, '#9fd8ff', this.rand(0.1, 0.24), this.rand(1, 2.4));
      }
      this.ring(x, y, 6, 30, '#9fd8ff', 0.2, 3);
      this.shake(2.2);
    },

    parry(x, y) {
      for (let i = 0; i < 3; i++) this.ring(x, y, 6, 90 + i * 26, '#ffffff', 0.3 + i * 0.06, 3 - i * 0.6);
      for (let i = 0; i < 14; i++) {
        const a = this.rand(0, Math.PI * 2), sp = this.rand(120, 380);
        this.spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp, '#ffffff', this.rand(0.14, 0.3), this.rand(1.4, 3));
      }
      this.flash(0.3, '#ffffff');
      this.shake(6);
    },

    burst(x, y, color, scale, count) {
      const n = Math.round((count || 26) * this.quality);
      for (let i = 0; i < n; i++) {
        const a = this.rand(0, Math.PI * 2), sp = this.rand(80, 460) * scale;
        this.spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp, color, this.rand(0.2, 0.6), this.rand(1.5, 4) * scale, 'spark');
      }
      this.ring(x, y, 10, 90 * scale, color, 0.36, 6 * scale);
      this.ring(x, y, 4, 52 * scale, '#ffffff', 0.2, 3);
      this.flash(Math.min(0.28, 0.07 * scale), color);
      this.shake(4 * scale);
    },

    ring(x, y, r0, r1, color, life, w) {
      this.rings.push({ x, y, r0, r1, color, life, max: life, w: w || 3 });
    },

    // Sóng xung kích: hai vòng giãn không đều + lõi mờ, đọc rõ mà không che bàn đấu.
    shockwave(x, y, radius, color, life) {
      this.shocks.push({ x, y, r: radius || 80, color: color || '#ffffff', life: life || 0.34, max: life || 0.34 });
    },

    // Impact hiện đại: lõi sáng + sóng + tia định hướng + mảnh vỡ, một lần gọi.
    impact(x, y, color, power, dirX, element) {
      const p = Math.max(10, power || 40);
      const q = this.quality;
      const col = color || '#ffffff';
      const r = (a, b) => this.rand(a, b);
      this.addPart({ x, y, vx: 0, vy: 0, color: '#ffffff', life: 0.11, max: 0.11,
        size: 26 + p * 0.65, kind: 'flash', grav: 0, drag: 1, rot: 0, vr: 0 });
      this.shockwave(x, y, 54 + p * 1.35, col, 0.32);
      this.ring(x, y, 6, 30 + p * 0.9, '#ffffff', 0.16, 2.4);
      const n = Math.round((7 + p * 0.09) * q);
      const bias = dirX || 0;
      for (let i = 0; i < n; i++) {
        const a = r(0, Math.PI * 2), sp = r(190, 560 + p * 8);
        this.spark(x, y, Math.cos(a) * sp + bias * 170, Math.sin(a) * sp - 60,
          i % 4 === 0 ? '#ffffff' : col, r(0.12, 0.3), r(1.1, 2.8), 'spark');
      }
      if (element && element !== 'loi') this.elementBurst(x, y, element, col);
      this.flash(Math.min(0.16, 0.03 + p * 0.0022), col);
      this.shake(2.2 + p * 0.16);
    },

    // vệt chém hình lưỡi liềm
    slash(x, y, ang, r, color, w, life, sweep) {
      this.arcs.push({
        x, y, ang, r, color, w: w || 16, life: life || 0.2, max: life || 0.2,
        sweep: sweep || 2.0, rot: 0
      });
    },

    bolt(x1, y1, x2, y2, color, life, w) {
      const pts = [];
      const seg = 9, dx = (x2 - x1) / seg, dy = (y2 - y1) / seg;
      pts.push({ x: x1, y: y1 });
      for (let i = 1; i < seg; i++) {
        const jitter = (this.rng() - 0.5) * 34;
        pts.push({ x: x1 + dx * i - dy / seg * jitter * 0.5, y: y1 + dy * i + dx / seg * jitter * 0.5 });
      }
      pts.push({ x: x2, y: y2 });
      this.bolts.push({ pts, color, life: life || 0.16, max: life || 0.16, w: w || 3 });
    },

    dust(x, y, dirX, n) {
      const c = Math.round((n || 6) * this.quality);
      for (let i = 0; i < c; i++) {
        this.spark(x + this.rand(-14, 14), y, this.rand(-70, 70) + dirX * 80, this.rand(-150, -30), '#7a7f92', this.rand(0.3, 0.65), this.rand(3, 8), 'smoke');
      }
    },

    trail(x, y, color, size) {
      this.spark(x, y, this.rand(-20, 20), this.rand(-20, 20), color, this.rand(0.16, 0.36), size || 5, 'smoke');
    },

    text(x, y, str, color, size, vy) {
      this.texts.push({ x, y, str, color, size: size || 22, life: 0.85, max: 0.85, vy: vy === undefined ? -90 : vy });
    },

    clear() {
      this.parts.length = 0; this.rings.length = 0; this.arcs.length = 0;
      this.bolts.length = 0; this.texts.length = 0; this.ghosts.length = 0;
      this.xs.length = 0; this.reticles.length = 0; this.shocks.length = 0;
      this.flashA = 0; this.shakeAmp = 0;
    },

    ghost(snap) {
      this.ghosts.push(Object.assign({ life: 0.26, max: 0.26 }, snap));
    },

    // hào quang nguyên tố quanh nhân vật
    aura(x, y, kind, color) {
      const r = (a, b) => this.rand(a, b);
      switch (kind) {
        case 'ember': this.spark(x + r(-16, 16), y + r(-20, 0), r(-12, 12), r(-80, -34), '#ff9a3c', r(0.3, 0.7), r(1.4, 3), 'dot'); break;
        case 'spark': this.spark(x + r(-18, 18), y + r(-90, 0), 0, r(-44, -12), color, r(0.2, 0.5), r(1, 2), 'dot'); break;
        case 'snow': this.spark(x + r(-20, 20), y + r(-100, 0), r(-8, 8), r(-12, 24), '#dff4ff', r(0.5, 1), r(1.4, 2.6), 'dot'); break;
        case 'wind': this.spark(x + r(-26, 26), y + r(-90, 0), r(-56, -20), r(-12, 12), color, r(0.18, 0.4), r(1.6, 3), 'spark'); break;
        case 'blood': this.spark(x + r(-16, 16), y + r(-80, 0), 0, r(-32, -8), '#ff5c85', r(0.25, 0.6), r(1.4, 2.8), 'dot'); break;
        case 'light': this.spark(x + r(-18, 18), y + r(-90, 0), 0, r(-42, -14), '#ffe9a8', r(0.3, 0.7), r(1.2, 2.4), 'dot'); break;
        default: this.spark(x + r(-16, 16), y + r(-80, 0), 0, r(-30, -8), color, r(0.2, 0.5), r(1.2, 2.4), 'dot');
      }
    },

    // dấu X lớn cho đòn nặng / tuyệt kỹ
    xslash(x, y, size, color, life) {
      this.xs.push({ x, y, size, color, life: life || 0.3, max: life || 0.3, rot: this.rand(-0.35, 0.35) });
    },

    // vòng ngắm trên mục tiêu bị trúng đòn lớn
    reticle(x, y, color, life) {
      this.reticles.push({ x, y, color, life: life || 0.42, max: life || 0.42 });
    },

    elementBurst(x, y, el, color) {
      const r = (a, b) => this.rand(a, b);
      if (el === 'loi') {
        for (let i = 0; i < 3; i++) this.bolt(x + r(-30, 30), y + r(-30, 20), x + r(-50, 50), y + r(-60, 10), color, 0.12, 2);
      } else if (el === 'hoa') {
        for (let i = 0; i < 8; i++) this.spark(x + r(-20, 20), y + r(-20, 20), r(-40, 40), r(-90, -20), '#ff9a3c', r(0.3, 0.7), r(1.5, 3), 'dot');
      } else if (el === 'bang') {
        for (let i = 0; i < 6; i++) this.addPart({ x, y, vx: r(-160, 160), vy: r(-220, -40), color: '#dff4ff', life: r(0.4, 0.8), size: r(2, 4), kind: 'shard', grav: 1100, drag: 0.99, bounce: true, rot: r(0, 6.28), vr: r(-6, 6) });
      } else if (el === 'phong') {
        for (let i = 0; i < 4; i++) this.speedline(x, y, i % 2 ? 1 : -1, color);
      } else if (el === 'huyet') {
        for (let i = 0; i < 7; i++) this.spark(x + r(-16, 16), y + r(-16, 16), r(-60, 60), r(-120, -20), '#ff5c85', r(0.3, 0.7), r(1.5, 3), 'dot');
      } else if (el === 'quang') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.283;
          this.spark(x, y, Math.cos(a) * 120, Math.sin(a) * 120, '#ffe9a8', 0.3, 2, 'spark');
        }
      }
    },

    speedline(x, y, dir, color) {
      this.addPart({ x, y: y + this.rand(-90, -20), vx: dir * this.rand(20, 60), vy: 0, color, life: this.rand(0.14, 0.26), size: this.rand(30, 70), kind: 'line', grav: 0, drag: 0.98, rot: 0, vr: 0, dir });
    },

    flash(a, color) { this.flashA = Math.max(this.flashA, a * this.motion); this.flashColor = color || '#fff'; },
    shake(a) { this.shakeAmp = Math.min(26, Math.max(this.shakeAmp, a * this.motion)); this.shakeT = 1; },

    // ---------- ambient theo map ----------
    ambientSpawn(mapId, camX) {
      const R = this.rng;
      const x = camX + (R() - 0.5) * 1500;
      if (mapId === 'rooftop') {
        this.ambient.push({ x, y: -760, vx: -60, vy: 620 + R() * 260, life: 1.6, max: 1.6, kind: 'rain', size: 8 + R() * 14, color: '#8fc7ff' });
      } else if (mapId === 'shrine') {
        this.ambient.push({ x, y: -520, vx: -30 + R() * 60, vy: 40 + R() * 50, life: 6, max: 6, kind: 'petal', size: 4 + R() * 4, color: R() > 0.5 ? '#ff9d5c' : '#ffd0a8', rot: R() * 6, vr: (R() - 0.5) * 3 });
      } else if (mapId === 'forge') {
        this.ambient.push({ x, y: 40, vx: (R() - 0.5) * 50, vy: -80 - R() * 130, life: 2.4, max: 2.4, kind: 'ember', size: 1.6 + R() * 2.6, color: R() > 0.4 ? '#ff9a3c' : '#ffd27a' });
      } else {
        this.ambient.push({ x, y: -600 + R() * 700, vx: (R() - 0.5) * 16, vy: (R() - 0.5) * 16, life: 4, max: 4, kind: 'star', size: 1 + R() * 2, color: R() > 0.6 ? '#c9a8ff' : '#ffffff' });
      }
    },

    // ---------- update ----------
    update(dt) {
      this.t += dt;
      const P = this.parts;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.life -= dt;
        if (p.life <= 0) { P.splice(i, 1); continue; }
        p.vy += p.grav * dt;
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'smoke') p.size += dt * 26;
        if (p.kind === 'shard' || p.kind === 'line') p.rot = (p.rot || 0) + (p.vr || 0) * dt;
        if (p.bounce && p.y >= 0 && p.vy > 0) {
          p.y = 0; p.vy *= -0.42; p.vx *= 0.72; p.vr *= 0.8;
          if (Math.abs(p.vy) < 46) p.vy = 0;
        }
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i]; r.life -= dt; if (r.life <= 0) this.rings.splice(i, 1);
      }
      for (let i = this.shocks.length - 1; i >= 0; i--) {
        const w = this.shocks[i]; w.life -= dt; if (w.life <= 0) this.shocks.splice(i, 1);
      }
      for (let i = this.arcs.length - 1; i >= 0; i--) {
        const a = this.arcs[i]; a.life -= dt; a.rot += dt * 1.2; if (a.life <= 0) this.arcs.splice(i, 1);
      }
      for (let i = this.bolts.length - 1; i >= 0; i--) {
        const b = this.bolts[i]; b.life -= dt; if (b.life <= 0) this.bolts.splice(i, 1);
      }
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i]; t.life -= dt; t.y += t.vy * dt; t.vy *= 0.94; if (t.life <= 0) this.texts.splice(i, 1);
      }
      for (let i = this.ghosts.length - 1; i >= 0; i--) {
        const g = this.ghosts[i]; g.life -= dt; if (g.life <= 0) this.ghosts.splice(i, 1);
      }
      for (let i = this.xs.length - 1; i >= 0; i--) {
        const x = this.xs[i]; x.life -= dt; if (x.life <= 0) this.xs.splice(i, 1);
      }
      for (let i = this.reticles.length - 1; i >= 0; i--) {
        const r = this.reticles[i]; r.life -= dt; if (r.life <= 0) this.reticles.splice(i, 1);
      }
      for (let i = this.ambient.length - 1; i >= 0; i--) {
        const a = this.ambient[i]; a.life -= dt;
        a.x += a.vx * dt; a.y += a.vy * dt;
        if (a.kind === 'petal') { a.rot += a.vr * dt; a.vx += Math.sin(this.t * 2 + a.x * 0.01) * 6 * dt; }
        if (a.life <= 0) this.ambient.splice(i, 1);
      }
      if (this.shakeT > 0) { this.shakeT -= dt * 6; if (this.shakeT <= 0) { this.shakeT = 0; this.shakeAmp = 0; } }
      this.shakeAmp *= Math.pow(0.86, dt * 60);
      this.flashA = Math.max(0, this.flashA - dt * this.flashDecay);
    },

    // ---------- draw ----------
    drawAmbient(ctx) {
      ctx.save();
      for (const a of this.ambient) {
        const k = Math.min(1, a.life / a.max);
        ctx.globalAlpha = a.kind === 'star' ? k * (0.35 + 0.65 * Math.abs(Math.sin(this.t * 2 + a.x))) : k * 0.8;
        if (a.kind === 'rain') {
          ctx.strokeStyle = a.color; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x - 6, a.y + a.size); ctx.stroke();
        } else if (a.kind === 'petal') {
          ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
          ctx.fillStyle = a.color; ctx.beginPath(); ctx.ellipse(0, 0, a.size, a.size * 0.45, 0, 0, 6.283); ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = a.color;
          ctx.beginPath(); ctx.arc(a.x, a.y, a.size, 0, 6.283); ctx.fill();
        }
      }
      ctx.restore();
    },

    drawBack(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const r of this.rings) {
        const k = 1 - r.life / r.max;
        const ease = 1 - Math.pow(1 - k, 3);
        const rad = r.r0 + (r.r1 - r.r0) * ease;
        ctx.globalAlpha = (1 - k) * 0.22;
        ctx.strokeStyle = r.color; ctx.lineWidth = (r.w * (1 - k) + 0.6) * 3.4;
        ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = (1 - k) * 0.95;
        ctx.lineWidth = r.w * (1 - k) + 0.6;
        ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.283); ctx.stroke();
      }
      for (const w of this.shocks) {
        const k = 1 - w.life / w.max;
        const ease = 1 - Math.pow(1 - k, 2.6);
        const rad = 8 + w.r * ease;
        ctx.globalAlpha = (1 - k) * 0.30;
        ctx.strokeStyle = w.color; ctx.lineWidth = 15 * (1 - ease) + 2;
        ctx.beginPath(); ctx.arc(w.x, w.y, rad, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4 * (1 - k) + 0.5;
        ctx.beginPath(); ctx.arc(w.x, w.y, rad * 0.92, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = (1 - k) * 0.16;
        ctx.fillStyle = w.color;
        ctx.beginPath(); ctx.arc(w.x, w.y, rad * 0.55, 0, 6.283); ctx.fill();
      }
      for (const b of this.bolts) {
        const k = b.life / b.max;
        ctx.globalAlpha = k;
        ctx.strokeStyle = b.color; ctx.lineWidth = b.w * 3.2; ctx.globalAlpha = k * 0.28;
        ctx.beginPath(); ctx.moveTo(b.pts[0].x, b.pts[0].y);
        for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i].x, b.pts[i].y);
        ctx.stroke();
        ctx.globalAlpha = k; ctx.lineWidth = b.w; ctx.strokeStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(b.pts[0].x, b.pts[0].y);
        for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i].x, b.pts[i].y);
        ctx.stroke();
        ctx.strokeStyle = b.color; ctx.lineWidth = b.w * 1.8; ctx.globalAlpha = k * 0.55; ctx.stroke();
      }
      ctx.restore();
    },

    drawFront(ctx) {
      const P = this.parts;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of P) {
        const k = p.life / p.max;
        ctx.globalAlpha = Math.min(1, k * 1.5);
        if (p.kind === 'spark') {
          const l = Math.min(34, Math.hypot(p.vx, p.vy) * 0.045);
          const n = Math.hypot(p.vx, p.vy) || 1;
          const tx = p.x - p.vx / n * l, ty = p.y - p.vy / n * l;
          ctx.strokeStyle = p.color; ctx.lineWidth = p.size * k * 3.2;
          ctx.globalAlpha = Math.min(1, k * 0.22);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.globalAlpha = Math.min(1, k * 1.5);
          ctx.lineWidth = p.size * k;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.min(1, k * 1.4);
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * 0.45), 0, 6.283); ctx.fill();
        } else if (p.kind === 'shard') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
          ctx.fillStyle = p.color; ctx.globalAlpha = Math.min(1, k * 1.7);
          ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.7, 0); ctx.lineTo(0, p.size); ctx.lineTo(-p.size * 0.7, 0); ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (p.kind === 'line') {
          ctx.strokeStyle = p.color; ctx.globalAlpha = k * 0.7; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (p.dir || 1) * p.size, p.y); ctx.stroke();
        } else if (p.kind === 'flash') {
          const rr = p.size * (1.9 - k * 0.9);
          const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rr);
          g.addColorStop(0, 'rgba(255,255,255,' + (k * 0.98) + ')');
          g.addColorStop(0.22, 'rgba(255,255,255,' + (k * 0.72) + ')');
          g.addColorStop(0.55, p.color === '#ffffff' ? 'rgba(255,255,255,' + (k * 0.28) + ')' : p.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.283); ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.4, p.size * (p.kind === 'smoke' ? k : 1)), 0, 6.283); ctx.fill();
        }
      }
      // lớp sóng xung kích trước nhân vật: vòng trắng sắc + viền màu mờ
      for (const w of this.shocks) {
        const k = 1 - w.life / w.max;
        const rad = 8 + w.r * (1 - Math.pow(1 - k, 2.6));
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2 * (1 - k) + 0.6;
        ctx.beginPath(); ctx.arc(w.x, w.y, rad, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = (1 - k) * 0.4;
        ctx.strokeStyle = w.color; ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(w.x, w.y, rad * 1.06, 0, 6.283); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // dấu X lớn
      for (const xx of this.xs) {
        const k = xx.life / xx.max;
        const s2 = xx.size * (1 + (1 - k) * 0.3);
        ctx.save(); ctx.translate(xx.x, xx.y); ctx.rotate(xx.rot);
        ctx.globalAlpha = k;
        ctx.strokeStyle = xx.color; ctx.lineWidth = 7 * k + 2;
        ctx.beginPath(); ctx.moveTo(-s2, -s2); ctx.lineTo(s2, s2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s2, s2); ctx.lineTo(s2, -s2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-s2, -s2); ctx.lineTo(s2, s2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s2, s2); ctx.lineTo(s2, -s2); ctx.stroke();
        ctx.restore();
      }
      // vòng ngắm
      for (const r of this.reticles) {
        const k = r.life / r.max;
        ctx.save(); ctx.globalAlpha = k * 0.9;
        ctx.strokeStyle = r.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(r.x, r.y, 30 + (1 - k) * 14, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = k * 0.5;
        ctx.beginPath(); ctx.arc(r.x, r.y, 44 + (1 - k) * 20, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = k;
        ctx.strokeStyle = '#fff';
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          ctx.beginPath(); ctx.moveTo(r.x + dx * 26, r.y + dy * 26); ctx.lineTo(r.x + dx * 40, r.y + dy * 40); ctx.stroke();
        }
        ctx.restore();
      }
      // vệt chém
      for (const a of this.arcs) {
        const k = a.life / a.max;
        const sweep = a.sweep * (1 - Math.pow(1 - k, 3) * 0.25);
        ctx.globalAlpha = k * 0.9;
        const outer = a.r + a.w * 0.5, inner = Math.max(2, a.r - a.w * 0.5);
        ctx.beginPath();
        ctx.arc(a.x, a.y, outer, a.ang - sweep / 2, a.ang + sweep / 2);
        ctx.arc(a.x, a.y, inner, a.ang + sweep / 2, a.ang - sweep / 2, true);
        ctx.closePath();
        ctx.fillStyle = a.color; ctx.fill();
        ctx.globalAlpha = k * 0.95;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r + a.w * 0.28, a.ang - sweep / 2, a.ang + sweep / 2); ctx.stroke();
      }
      ctx.restore();

      // damage numbers
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const t of this.texts) {
        const k = t.life / t.max;
        const pop = 1 + (1 - k) * 0.18;
        ctx.save();
        ctx.translate(t.x, t.y); ctx.scale(pop, pop);
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.font = `900 ${t.size}px "Segoe UI", system-ui, sans-serif`;
        ctx.shadowColor = t.color; ctx.shadowBlur = 14 * k;
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.9)';
        ctx.strokeText(t.str, 0, 0);
        ctx.fillStyle = t.color; ctx.fillText(t.str, 0, 0);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = Math.min(1, k) * 0.75;
        ctx.fillStyle = '#ffffff'; ctx.fillText(t.str, 0, -1.5);
        ctx.restore();
      }
      ctx.restore();
    }
  };

  window.HA = window.HA || {};
  window.HA.FX = FX;
})();
