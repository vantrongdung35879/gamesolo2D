/* Hustle Arena — fighter.js
 * Vật lý, state machine chiến đấu, pose và render nhân vật người que có bản sắc riêng.
 */
(function () {
  'use strict';

  const GRAV = 2500, MAXFALL = 1650, FLOOR = 0;
  const D = Math.PI;

  // ---------- bảng pose (góc: 0 = chúc xuống, +PI/2 = hướng tới trước, PI = giơ lên) ----------
  const POSES = {
    slashH: [
      { t: 0, lean: 0.06, aF: [-0.5, 0.5], aB: [0.4, 0.5], lF: [0.18, 0.1], lB: [-0.22, 0.12], hip: 62 },
      { t: 0.34, lean: -0.34, aF: [-1.25, -0.35], aB: [0.7, 0.5], lF: [0.3, 0.12], lB: [-0.34, 0.16], hip: 60 },
      { t: 0.56, lean: 0.46, aF: [1.42, 0.28], aB: [-0.55, 0.6], lF: [0.52, 0.06], lB: [-0.5, 0.2], hip: 60 },
      { t: 1, lean: 0.14, aF: [0.85, 0.55], aB: [0.1, 0.5], lF: [0.28, 0.1], lB: [-0.26, 0.16], hip: 62 }
    ],
    slashV: [
      { t: 0, lean: 0.06, aF: [-0.4, 0.5], aB: [0.4, 0.5], lF: [0.18, 0.1], lB: [-0.22, 0.12], hip: 62 },
      { t: 0.36, lean: -0.22, aF: [2.75, 0.35], aB: [1.2, 0.5], lF: [0.24, 0.14], lB: [-0.3, 0.2], hip: 66 },
      { t: 0.56, lean: 0.5, aF: [0.62, 0.12], aB: [-0.3, 0.6], lF: [0.55, 0.05], lB: [-0.55, 0.25], hip: 52 },
      { t: 1, lean: 0.2, aF: [0.3, 0.5], aB: [0.1, 0.5], lF: [0.3, 0.1], lB: [-0.28, 0.18], hip: 60 }
    ],
    thrust: [
      { t: 0, lean: 0.1, aF: [0.2, 0.9], aB: [0.3, 0.6], lF: [0.2, 0.12], lB: [-0.3, 0.15], hip: 62 },
      { t: 0.34, lean: -0.2, aF: [-0.9, 1.5], aB: [0.8, 0.4], lF: [0.26, 0.16], lB: [-0.42, 0.2], hip: 60 },
      { t: 0.55, lean: 0.34, aF: [1.55, 0.05], aB: [-0.5, 0.5], lF: [0.5, 0.06], lB: [-0.6, 0.24], hip: 58 },
      { t: 1, lean: 0.15, aF: [1.0, 0.3], aB: [0.0, 0.5], lF: [0.3, 0.1], lB: [-0.34, 0.2], hip: 62 }
    ],
    punch: [
      { t: 0, lean: 0.08, aF: [0.5, 1.0], aB: [0.2, 1.2], lF: [0.2, 0.12], lB: [-0.24, 0.14], hip: 62 },
      { t: 0.32, lean: -0.26, aF: [-0.35, 1.9], aB: [0.5, 1.2], lF: [0.26, 0.16], lB: [-0.36, 0.2], hip: 61 },
      { t: 0.54, lean: 0.4, aF: [1.6, 0.0], aB: [-0.35, 0.8], lF: [0.48, 0.08], lB: [-0.55, 0.22], hip: 60 },
      { t: 1, lean: 0.16, aF: [1.05, 0.35], aB: [0.15, 0.9], lF: [0.3, 0.1], lB: [-0.3, 0.16], hip: 62 }
    ],
    uppercut: [
      { t: 0, lean: 0.1, aF: [0.3, 1.1], aB: [0.4, 1.0], lF: [0.22, 0.12], lB: [-0.26, 0.16], hip: 60 },
      { t: 0.34, lean: 0.35, aF: [0.05, 1.5], aB: [0.5, 1.0], lF: [0.5, 0.35], lB: [-0.3, 0.4], hip: 50 },
      { t: 0.55, lean: -0.3, aF: [2.85, 0.1], aB: [-0.3, 0.8], lF: [0.1, 0.05], lB: [-0.1, 0.2], hip: 70 },
      { t: 1, lean: 0.1, aF: [2.3, 0.4], aB: [0.1, 0.8], lF: [0.25, 0.12], lB: [-0.25, 0.16], hip: 62 }
    ],
    kick: [
      { t: 0, lean: 0.1, aF: [0.4, 0.7], aB: [0.3, 0.7], lF: [0.2, 0.12], lB: [-0.25, 0.16], hip: 62 },
      { t: 0.32, lean: -0.3, aF: [0.9, 0.5], aB: [-0.4, 0.6], lF: [1.0, 1.1], lB: [-0.3, 0.2], hip: 64 },
      { t: 0.55, lean: 0.36, aF: [0.3, 0.6], aB: [1.0, 0.4], lF: [1.5, 0.05], lB: [-0.45, 0.22], hip: 62 },
      { t: 1, lean: 0.14, aF: [0.2, 0.6], aB: [0.4, 0.6], lF: [0.6, 0.3], lB: [-0.3, 0.18], hip: 62 }
    ],
    shoot: [
      { t: 0, lean: 0.08, aF: [1.2, 0.6], aB: [1.0, 0.7], lF: [0.22, 0.12], lB: [-0.28, 0.16], hip: 62 },
      { t: 0.34, lean: -0.1, aF: [1.5, 1.1], aB: [1.35, 1.2], lF: [0.3, 0.16], lB: [-0.4, 0.22], hip: 62 },
      { t: 0.55, lean: 0.16, aF: [1.6, 0.1], aB: [1.4, 0.15], lF: [0.4, 0.1], lB: [-0.5, 0.24], hip: 62 },
      { t: 1, lean: 0.1, aF: [1.4, 0.4], aB: [1.25, 0.5], lF: [0.3, 0.12], lB: [-0.34, 0.2], hip: 62 }
    ],
    cast: [
      { t: 0, lean: 0.1, aF: [0.9, 0.8], aB: [0.7, 0.9], lF: [0.24, 0.14], lB: [-0.3, 0.18], hip: 62 },
      { t: 0.36, lean: -0.16, aF: [2.4, 0.5], aB: [2.1, 0.6], lF: [0.32, 0.18], lB: [-0.4, 0.24], hip: 64 },
      { t: 0.56, lean: 0.28, aF: [1.75, 0.15], aB: [1.55, 0.25], lF: [0.45, 0.1], lB: [-0.5, 0.22], hip: 60 },
      { t: 1, lean: 0.12, aF: [1.2, 0.5], aB: [1.0, 0.6], lF: [0.3, 0.12], lB: [-0.32, 0.2], hip: 62 }
    ],
    slam: [
      { t: 0, lean: 0.1, aF: [0.4, 0.8], aB: [0.3, 0.8], lF: [0.2, 0.12], lB: [-0.24, 0.14], hip: 62 },
      { t: 0.34, lean: -0.2, aF: [2.9, 0.2], aB: [2.7, 0.3], lF: [0.3, 0.3], lB: [-0.3, 0.34], hip: 72 },
      { t: 0.54, lean: 0.5, aF: [0.35, 0.1], aB: [0.3, 0.15], lF: [0.9, 0.5], lB: [-0.7, 0.6], hip: 44 },
      { t: 1, lean: 0.2, aF: [0.4, 0.4], aB: [0.3, 0.4], lF: [0.45, 0.2], lB: [-0.35, 0.24], hip: 56 }
    ],
    dash: [
      { t: 0, lean: 0.2, aF: [0.9, 0.4], aB: [-0.3, 0.5], lF: [0.4, 0.2], lB: [-0.5, 0.4], hip: 62 },
      { t: 0.3, lean: 0.62, aF: [1.2, 0.2], aB: [-0.9, 0.4], lF: [0.8, 0.3], lB: [-0.9, 0.6], hip: 56 },
      { t: 0.6, lean: 0.7, aF: [1.5, 0.1], aB: [-1.0, 0.3], lF: [1.0, 0.2], lB: [-1.0, 0.5], hip: 54 },
      { t: 1, lean: 0.3, aF: [1.0, 0.4], aB: [-0.4, 0.5], lF: [0.5, 0.2], lB: [-0.6, 0.4], hip: 60 }
    ],
    reap: [
      { t: 0, lean: 0.1, aF: [-0.3, 0.8], aB: [0.5, 0.7], lF: [0.24, 0.14], lB: [-0.3, 0.18], hip: 62 },
      { t: 0.34, lean: -0.4, aF: [-1.5, 0.2], aB: [0.9, 0.5], lF: [0.34, 0.2], lB: [-0.44, 0.24], hip: 58 },
      { t: 0.56, lean: 0.5, aF: [1.5, -0.1], aB: [-0.7, 0.6], lF: [0.6, 0.08], lB: [-0.62, 0.28], hip: 52 },
      { t: 1, lean: 0.18, aF: [0.9, 0.5], aB: [0.0, 0.5], lF: [0.3, 0.12], lB: [-0.34, 0.2], hip: 60 }
    ],
    guard: [
      { t: 0, lean: 0.1, aF: [0.9, 1.7], aB: [0.8, 1.8], lF: [0.25, 0.2], lB: [-0.3, 0.22], hip: 58 },
      { t: 0.5, lean: 0.16, aF: [1.0, 1.9], aB: [0.9, 2.0], lF: [0.3, 0.24], lB: [-0.34, 0.26], hip: 56 },
      { t: 1, lean: 0.1, aF: [0.9, 1.7], aB: [0.8, 1.8], lF: [0.25, 0.2], lB: [-0.3, 0.22], hip: 58 }
    ]
  };

  function lerp(a, b, k) { return a + (b - a) * k; }
  function lerpArr(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; }

  function samplePose(keys, t) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1] || keys[i];
    const span = Math.max(0.0001, b.t - a.t);
    const k = Math.max(0, Math.min(1, (t - a.t) / span));
    const e = k * k * (3 - 2 * k);
    return {
      lean: lerp(a.lean, b.lean, e),
      aF: lerpArr(a.aF, b.aF, e),
      aB: lerpArr(a.aB, b.aB, e),
      lF: lerpArr(a.lF, b.lF, e),
      lB: lerpArr(a.lB, b.lB, e),
      hip: lerp(a.hip, b.hip, e)
    };
  }

  function dirOf(ang, len) { return { x: Math.sin(ang) * len, y: -Math.cos(ang) * len }; }

  // ---------- basic attacks theo hệ nhân vật ----------
  function buildBasic(c) {
    const spd = c.speed / 275;
    const heavy = c.build > 1.15;
    const basic = {
      n: {
        name: heavy ? 'Trọng Kích' : 'Liên Kích', type: heavy ? 'punch' : 'slash', pose: heavy ? 'punch' : 'slashH',
        startup: heavy ? 8 : 5, active: heavy ? 10 : 16, recovery: heavy ? 16 : 10,
        dmg: Math.round((heavy ? 24 : 15)), hits: heavy ? 2 : 3, interval: heavy ? 13 : 6,
        hitstun: 12, kbx: 70, kby: -20, reach: 76, hitH: 70, yOff: -72,
        color: c.color, shake: 3, sfx: 'slash', cancel: true
      },
      up: {
        name: 'Phản Không', type: 'kick', pose: 'uppercut', dir: 'up',
        startup: 7, active: 8, recovery: 18, dmg: 34, hitstun: 20,
        kbx: 60, kby: -470, reach: 70, hitH: 104, yOff: -94, launcher: true,
        color: c.color, shake: 6, sfx: 'slash', cancel: true
      },
      down: {
        name: 'Hạ Bàn', type: 'kick', pose: 'slam', dir: 'down',
        startup: 9, active: 7, recovery: 18, dmg: 30, hitstun: 18,
        kbx: 160, kby: -40, reach: 88, hitH: 46, yOff: -26, knockdown: true,
        color: c.color, shake: 5, sfx: 'slash', cancel: true
      },
      fwd: {
        name: 'Trọng Trảm', type: 'slash', pose: 'slashV', dir: 'fwd',
        startup: 12, active: 8, recovery: 20, dmg: 48, hitstun: 22,
        kbx: 260, kby: -110, reach: 92, hitH: 86, yOff: -76,
        color: c.color, shake: 8, sfx: 'heavy', cancel: true
      }
    };
    // đánh thường cũng mang nguyên tố
    const el = (window.HA.ELEMENTS && window.HA.ELEMENTS[c.element]) || {};
    for (const k in basic) {
      const m = basic[k];
      if (el.dmgMul) m.dmg = Math.round(m.dmg * el.dmgMul);
      if (el.burn) m.burn = el.burn;
      if (el.slow) { m.slow = el.slow; m.slowTime = el.slowTime || 1.2; }
      if (el.lifesteal) m.lifesteal = Math.max(m.lifesteal || 0, el.lifesteal);
      if (el.pushMul) m.kbx = Math.round((m.kbx || 0) * el.pushMul);
    }
    return basic;
  }

  // ---------- chuỗi đánh thường 6 nhịp, riêng cho từng archetype ----------
  const STRING_STEPS = {
    kiem: [
      ['Chém nhanh', 'slashH', 'slash', 4, 7, 9, 0.78, { reach: 78, shake: 2 }],
      ['Chém hất', 'uppercut', 'slash', 6, 8, 14, 1.02, { kby: -440, launcher: true, hitH: 112, yOff: -96, shake: 6 }],
      ['Quét thấp', 'slam', 'slash', 8, 7, 16, 0.98, { knockdown: true, yOff: -30, hitH: 50, reach: 94, kbx: 190 }],
      ['Đâm kiếm', 'thrust', 'slash', 9, 7, 16, 1.25, { reach: 112, kbx: 250, hitH: 64, shake: 6 }],
      ['Lao chém', 'dash', 'slash', 7, 10, 18, 1.32, { moveX: 500, reach: 108, kbx: 280, shake: 7 }],
      ['Bóng kiếm', 'reap', 'slash', 14, 12, 26, 1.95, { teleportBehind: true, knockdown: true, kbx: 360, kby: -240, reach: 116, shake: 12, sfx: 'heavy' }]
    ],
    quyen: [
      ['Đấm nhanh', 'punch', 'punch', 4, 7, 9, 0.82, { reach: 74, shake: 2 }],
      ['Thượng cú', 'uppercut', 'punch', 7, 8, 16, 1.12, { kby: -520, launcher: true, hitH: 116, yOff: -98, shake: 7 }],
      ['Đá thấp', 'kick', 'kick', 8, 7, 16, 1.04, { knockdown: true, yOff: -28, hitH: 52, reach: 88 }],
      ['Đấm thẳng', 'punch', 'punch', 9, 8, 17, 1.34, { reach: 98, kbx: 300, shake: 8 }],
      ['Xoay người', 'dash', 'punch', 8, 12, 20, 1.4, { moveX: 430, reach: 104, kbx: 330, shake: 9 }],
      ['Chỏ kết liễu', 'uppercut', 'punch', 14, 10, 26, 2.05, { teleportBehind: true, knockdown: true, kbx: 420, kby: -300, shake: 13, sfx: 'heavy' }]
    ],
    dao: [
      ['Đao trái', 'slashH', 'slash', 4, 6, 8, 0.72, { reach: 76, shake: 2 }],
      ['Đao hất', 'uppercut', 'slash', 6, 7, 12, 0.98, { kby: -420, launcher: true, hitH: 108, yOff: -94 }],
      ['Quét dao', 'slam', 'slash', 7, 6, 14, 0.94, { knockdown: true, yOff: -30, hitH: 50, reach: 86 }],
      ['Đâm kép', 'thrust', 'slash', 8, 8, 14, 1.18, { hits: 2, interval: 5, reach: 92 }],
      ['Lướt chém', 'dash', 'slash', 6, 10, 16, 1.28, { moveX: 580, reach: 98, invuln: true, shake: 6 }],
      ['Ẩn song đao', 'reap', 'slash', 12, 10, 22, 1.85, { teleportBehind: true, kbx: 340, kby: -260, reach: 108, shake: 11, sfx: 'heavy' }]
    ],
    cung: [
      ['Bắn nhanh', 'shoot', 'shot', 5, 5, 11, 0.78, { proj: { speed: 880, r: 12, life: 1.1, kind: 'arrow' } }],
      ['Tên hất', 'shoot', 'shot', 7, 5, 14, 0.98, { proj: { speed: 760, r: 12, life: 1.2, kind: 'arrow', kby: -440 } }],
      ['Tên sát đất', 'shoot', 'shot', 8, 5, 14, 0.96, { proj: { speed: 800, r: 12, life: 1.1, kind: 'arrow', ground: true } }],
      ['Tên xuyên', 'shoot', 'shot', 10, 5, 16, 1.3, { proj: { speed: 1080, r: 14, life: 1.2, kind: 'pierce', pierce: true } }],
      ['Lùi bắn', 'shoot', 'shot', 6, 5, 14, 1.12, { moveX: -320, proj: { speed: 840, r: 12, life: 1.1, kind: 'arrow' } }],
      ['Bắn sau lưng', 'shoot', 'shot', 12, 6, 22, 1.75, { teleportBehind: true, proj: { speed: 1020, r: 16, life: 1.3, kind: 'pierce', pierce: true }, shake: 10, sfx: 'heavy' }]
    ],
    phap: [
      ['Pháp đạn', 'cast', 'shot', 5, 5, 11, 0.76, { proj: { speed: 680, r: 16, life: 1.2, kind: 'orb' } }],
      ['Triệu hồi', 'cast', 'slash', 7, 8, 14, 1.02, { kby: -460, launcher: true, hitH: 110, yOff: -94 }],
      ['Pháp trận', 'slam', 'slash', 8, 7, 16, 1.0, { knockdown: true, yOff: -28, reach: 104, aoe: { r: 100, atX: 60, atY: 0, life: 0.4, kind: 'shock' } }],
      ['Châm xuyên', 'thrust', 'shot', 9, 5, 16, 1.28, { proj: { speed: 980, r: 16, life: 1.2, kind: 'pierce', pierce: true } }],
      ['Dịch pháp', 'dash', 'slash', 7, 9, 16, 1.22, { moveX: 400, reach: 98, invuln: true }],
      ['Trận sau lưng', 'cast', 'aoe', 13, 10, 24, 1.8, { teleportBehind: true, aoe: { r: 150, atX: 0, atY: 0, life: 0.7, kind: 'nova' }, kbx: 360, shake: 12, sfx: 'heavy' }]
    ],
    liem: [
      ['Quét liềm', 'reap', 'slash', 5, 8, 11, 0.82, { reach: 104, shake: 2 }],
      ['Liềm hất', 'uppercut', 'slash', 7, 9, 15, 1.08, { kby: -500, launcher: true, hitH: 118, yOff: -98 }],
      ['Quét thấp', 'reap', 'slash', 8, 8, 16, 1.02, { knockdown: true, yOff: -30, hitH: 54, reach: 116 }],
      ['Đâm liềm', 'thrust', 'slash', 9, 9, 17, 1.34, { reach: 114, kbx: 300 }],
      ['Lao quét', 'dash', 'slash', 7, 11, 18, 1.38, { moveX: 520, reach: 112, shake: 8 }],
      ['Kết liễm', 'reap', 'slash', 14, 12, 26, 2.02, { teleportBehind: true, knockdown: true, kbx: 430, kby: -320, reach: 124, shake: 13, sfx: 'heavy' }]
    ]
  };

  function buildString(c, basic) {
    const base = basic.n;
    const rows = STRING_STEPS[c.arch] || STRING_STEPS.kiem;
    const el = (window.HA.ELEMENTS && window.HA.ELEMENTS[c.element]) || {};
    return rows.map((row, i) => {
      const [name, pose, type, startup, active, recovery, mul, extra] = row;
      const m = Object.assign({}, base, {
        name, pose, type, startup, active, recovery,
        dmg: Math.max(1, Math.round(base.dmg * mul)),
        hits: 1, interval: 9, cost: 0, cd: 0,
        hitstun: 10 + i * 2, kbx: 60 + i * 32, kby: 0,
        reach: 80 + i * 4, hitH: 72, yOff: -72,
        color: c.color, shake: 3 + i, sfx: i === 5 ? 'heavy' : 'slash',
        string: true, stringStep: i + 1
      }, extra || {});
      if (el.dmgMul) m.dmg = Math.round(m.dmg * el.dmgMul);
      if (el.burn) m.burn = el.burn;
      if (el.slow) { m.slow = el.slow; m.slowTime = el.slowTime || 1.2; }
      if (el.lifesteal) m.lifesteal = Math.max(m.lifesteal || 0, el.lifesteal);
      if (el.pushMul && m.kbx) m.kbx = Math.round(m.kbx * el.pushMul);
      if (m.proj) m.proj = Object.assign({ color: c.color, dmg: m.dmg }, m.proj);
      if (m.aoe) m.aoe = Object.assign({ color: c.color, dmg: m.dmg }, m.aoe);
      return m;
    });
  }

  let UID = 1;

  class Fighter {
    constructor(charId, side, isBot) {
      const c = window.HA.CHARS[charId];
      this.id = UID++;
      this.char = c;
      this.charId = charId;
      this.side = side;              // 0 = xanh (trái), 1 = đỏ (phải)
      this.isBot = !!isBot;
      this.maxHp = c.hp;
      this.hp = c.hp;
      this.energy = 0;
      this.x = side === 0 ? -180 : 180;
      this.y = 0;
      this.vx = 0; this.vy = 0;
      this.facing = side === 0 ? 1 : -1;
      this.onGround = true;
      this.state = 'idle';
      this.stateT = 0;
      this.animT = 0;
      this.move = null;
      this.moveKind = '';
      this.moveFrame = 0;
      this.hitConfirmed = false;
      this.hitTargets = new Set();
      this.hitstun = 0;
      this.blockstun = 0;
      this.blocking = false;
      this.blockT = 0;
      this.invuln = 0;
      this.armor = 0;
      this.dead = false;
      this.airJumps = c.airJumps;
      this.airDashes = c.airDashes;
      this.dashCd = 0;
      this.cds = { S1: 0, S2: 0, S3: 0, ULT: 0, COMBO: 0 };
      this.buffs = { atk: 0, shield: 0, speed: 0, time: 0, dodge: 0, counter: 0 };
      this.combo = 0;
      this.comboT = 0;
      this.maxCombo = 0;
      this.dmgDealt = 0;
      this.flash = 0;
      this.landT = 0;
      this.trailT = 0;
      this.basic = buildBasic(c);
      this.basicString = buildString(c, this.basic);
      this.stringIndex = 0;
      this.stringT = 0;
      this.stringHit = false;
      this.stringBufferT = 0;
      this.chainCount = 0;
      this.recoilX = 0;
      this.recoilT = 0;
      this.squash = 0;
      this.skillIndex = -1;
      this.hist = [];
      this.throwMove = Object.assign({}, this.basic.n, {
        name: 'Vật Ngã', type: 'grab', pose: 'punch',
        startup: 4, active: 5, recovery: 26,
        dmg: 64, hits: 1, interval: 9,
        reach: 64, hitH: 86, yOff: -64,
        kbx: 280, kby: -200, hitstun: 24,
        knockdown: true, unblockable: true,
        cost: 0, cd: 0, shake: 9, color: c.color, sfx: 'heavy'
      });
      this.comboMove = Object.assign({}, this.basic.n, {
        name: 'Liên Hoàn Ảnh', type: 'slash', pose: 'slashH',
        startup: 5, active: 42, recovery: 20,
        dmg: 22, hits: 6, interval: 6,
        reach: 118, hitH: 96, yOff: -72,
        kbx: 55, kby: -30, hitstun: 14,
        cost: 40, shake: 5, color: c.color, combo: true
      });
      this.cmd = { mx: 0, my: 0, block: false, press: {} };
      this.aiT = 0; this.aiAction = null;
      this.lastDir = 'n';
      this.guardBreak = 0;
      this.hitStop = 0;
      this.koT = 0;
      this.platformY = null;
      this.dropT = 0;
      this.ambT = 0;
      this.burnTick = 0;
      this.status = { burn: 0, burnDps: 0, burnSrc: null, slow: 0, slowK: 0 };
      this.stats = { hits: 0, blocked: 0, parried: 0 };
    }

    get opp() { return this._opp; }

    reset(x, facing) {
      this.hp = this.maxHp; this.energy = 0; this.x = x; this.y = 0; this.vx = 0; this.vy = 0;
      this.facing = facing; this.onGround = true; this.state = 'idle'; this.stateT = 0;
      this.move = null; this.moveFrame = 0; this.hitstun = 0; this.blockstun = 0;
      this.dead = false; this.airJumps = this.char.airJumps; this.airDashes = this.char.airDashes;
      this.cds = { S1: 0, S2: 0, S3: 0, ULT: 0, COMBO: 0 };
      this.buffs = { atk: 0, shield: 0, speed: 0, time: 0, dodge: 0, counter: 0 };
      this.status = { burn: 0, burnDps: 0, burnSrc: null, slow: 0, slowK: 0 };
      this.stringIndex = 0; this.stringT = 0; this.stringHit = false; this.stringBufferT = 0;
      this.chainCount = 0; this.recoilX = 0; this.recoilT = 0; this.squash = 0; this.skillIndex = -1;
      this.combo = 0; this.comboT = 0; this.invuln = 0; this.armor = 0;
      this.flash = 0; this.landT = 0; this.trailT = 0;
      this.hitStop = 0; this.koT = 0; this.ambT = 0; this.burnTick = 0;
      this.platformY = null; this.dropT = 0;
      this.dmgDealt = 0; this.maxCombo = 0;
      this.aiT = 0; this.aiMove = 0; this.aiHold = 0; this.skillIndex = -1;
      this.stats = { hits: 0, blocked: 0, parried: 0 };
      this.blocking = false; this.blockT = 0;
      this.cmd = { mx: 0, my: 0, block: false, press: {} };
      this.hist.length = 0;
    }

    // ---------- truy vấn ----------
    get grounded() { return this.onGround; }
    hurtbox() {
      const h = this.state === 'knockdown' || this.state === 'dead' ? 40 : 112;
      return { x: this.x - 24, y: this.y - h, w: 48, h };
    }
    bodyCenter() { return { x: this.x, y: this.y - 66 }; }

    getMoveDir(dir) {
      const v = this.cmd;
      if (dir) return dir;
      if (v.my < -0.45) return 'up';
      if (v.my > 0.45) return 'down';
      if (v.mx * this.facing > 0.45) return 'fwd';
      if (v.mx * this.facing < -0.45) return 'back';
      return 'n';
    }

    // ---------- vòng update ----------
    update(dt, stage) {
      this.animT += dt;
      this.hist.push({ mx: this.cmd.mx, my: this.cmd.my });
      if (this.hist.length > 24) this.hist.shift();
      if (this.flash > 0) this.flash -= dt * 6;
      if (this.hitStop > 0) { this.hitStop -= dt; return; }

      // timers
      for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] = Math.max(0, this.cds[k] - dt);
      if (this.dashCd > 0) this.dashCd -= dt;
      if (this.invuln > 0) this.invuln -= dt;
      if (this.armor > 0) this.armor -= dt;
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.chainCount = 0; } }
      if (this.stringT > 0) { this.stringT -= dt; if (this.stringT <= 0) { this.stringIndex = 0; this.stringHit = false; this.stringBufferT = 0; } }
      if (this.recoilT > 0) { this.recoilT -= dt; this.recoilX *= Math.pow(0.86, dt * 60); }
      else this.recoilX = 0;
      if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 2.6);
      if (this.buffs.time > 0) {
        this.buffs.time -= dt;
        if (this.buffs.time <= 0) { this.buffs = { atk: 0, shield: 0, speed: 0, time: 0, dodge: 0, counter: 0 }; }
      }
      if (this.landT > 0) this.landT -= dt;
      if (this.blocking) this.blockT += dt;

      // trạng thái: thiêu đốt / làm chậm
      if (this.status.burn > 0) {
        this.status.burn -= dt;
        this.burnTick += dt;
        if (this.burnTick >= 0.28) {
          this.burnTick = 0;
          const d = this.status.burnDps * 0.28;
          this.hp = Math.max(0, this.hp - d);
          window.HA.FX.trail(this.x + (Math.random()*24-12), this.y - 50 - Math.random()*40, '#ff7a2f', 4);
          if (this.status.burnSrc) this.status.burnSrc.dmgDealt += d;
          if (this.hp <= 0) { this.die(); return; }
        }
      }
      if (this.status.slow > 0) this.status.slow -= dt;

      // hào quang nguyên tố
      if (!this.dead && window.HA.FX.quality > 0.4) {
        this.ambT += dt;
        if (this.ambT > 0.14) { this.ambT = 0; window.HA.FX.aura(this.x, this.y, this.char.amb, this.char.color); }
      }

      if (this.dead) { this.updateDead(dt); return; }

      // hồi năng lượng nhẹ
      this.energy = Math.min(100, this.energy + dt * 3.6);

      if (this.hitstun > 0) {
        this.hitstun -= dt;
        this.state = this.hitstun > 0 ? 'hitstun' : 'idle';
        this.physics(dt, stage);
        if (this.hitstun <= 0) { this.state = 'idle'; this.move = null; }
        return;
      }
      if (this.blockstun > 0) {
        this.blockstun -= dt;
        this.state = 'block';
        this.vx *= 0.9;
        this.physics(dt, stage);
        return;
      }
      if (this.state === 'knockdown') {
        this.stateT += dt;
        this.vx *= 0.86;
        this.physics(dt, stage);
        if (this.stateT > 0.55) { this.state = 'getup'; this.stateT = 0; }
        return;
      }
      if (this.state === 'getup') {
        this.stateT += dt;
        this.vx *= 0.8;
        this.physics(dt, stage);
        if (this.stateT > 0.24) { this.state = 'idle'; this.stateT = 0; }
        return;
      }

      // đang ra đòn
      if (this.move) { this.updateAttack(dt, stage); return; }

      // điều khiển
      this.handleCommands(stage);
      this.physics(dt, stage);
    }

    updateDead(dt) {
      this.koT += dt;
      this.vy += GRAV * dt * 0.6;
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.vx *= 0.94;
      if (this.y > FLOOR) { this.y = FLOOR; this.vy = 0; this.vx *= 0.8; }
    }

    updateAttack(dt, stage) {
      const m = this.move;
      const total = m.startup + m.active + m.recovery;
      this.moveFrame += dt * 60;
      const f = this.moveFrame;
      this.vx *= this.onGround ? Math.pow(0.86, dt * 60) : Math.pow(0.985, dt * 60);

      if (f >= total) {
        const wasCombo = this.moveKind === 'combo';
        this.move = null; this.moveFrame = 0;
        this.state = this.onGround ? 'idle' : 'fall';
        this.hitTargets.clear();
        this.hitConfirmed = false;
        this._actFor = null;
        if (wasCombo) {
          window.HA.FX.burst(this.x + this.facing * 64, this.y - 72, this.char.color, 1.7, 30);
          window.HA.FX.xslash(this.x + this.facing * 70, this.y - 72, 96, '#ffffff', 0.42);
          window.HA.FX.text(this.x, this.y - 170, 'COMBO FINISH', '#ffd75e', 26, -70);
          window.HA.FX.shake(14);
        }
        return;
      }

      // đệm nút 8 frame: tự sang nhịp tiếp theo ngay khi mở khung cancel
      if (this.stringBufferT > 0) {
        this.stringBufferT--;
        if (this.moveKind === 'string' && this.stringHit && f > m.startup + m.active * 0.4) {
          const idx = Math.min(5, this.stringIndex);
          if (this.startMove(this.basicString[idx], 'string')) {
            this.stringIndex = idx >= 5 ? 0 : idx + 1;
            this.stringHit = false;
            this.stringT = idx >= 5 ? 0 : 1.1;
            this.stringBufferT = 0;
            return;
          }
        }
      }

      // huỷ đòn (cancel) trong khung recovery nếu đòn trước đã trúng → nối combo / lướt áp sát
      if (this.hitConfirmed && f > m.startup + m.active * 0.6) {
        const p = this.cmd.press;
        if (p.dash && this.dashCd <= 0) {
          if (this.char.invulnDash) this.invuln = Math.max(this.invuln, this.char.invulnDash);
          const dd = Math.abs(this.cmd.mx) > 0.3 ? Math.sign(this.cmd.mx)
            : (this.opp ? Math.sign(this.opp.x - this.x) || this.facing : this.facing);
          this.facing = dd;
          this.move = null; this._actFor = null;
          if (this.onGround) {
            this.vx = dd * 780;
            this.dashCd = 0.42; this.invuln = 0.09;
            this.state = 'dash'; this.stateT = 0;
            window.HA.FX.dust(this.x, FLOOR, -dd, 8);
            window.HA.Audio && window.HA.Audio.sfx('dash');
          } else if (this.airDashes > 0) {
            this.airDashes--;
            this.vx = dd * 760; this.vy = Math.min(this.vy, -60);
            this.dashCd = 0.5; this.invuln = 0.1;
            window.HA.FX.ring(this.x, this.y - 40, 4, 40, this.char.color, 0.24, 3);
          }
          return;
        }
        if (p.attack || p.s1 || p.s2 || p.s3 || p.ult || p.combo) {
          this.tryActions(p);
          if (this.move !== m) return;
        }
      }
      this.physics(dt, stage);
    }

    hasQCF() {
      const h = this.hist, n = h.length;
      if (n < 8) return false;
      let stage = 0;
      for (let i = n - 1; i >= Math.max(0, n - 16); i--) {
        const s = h[i];
        const fwd = s.mx * this.facing > 0.5 && Math.abs(s.my) < 0.7;
        const df = s.mx * this.facing > 0.32 && s.my > 0.3;
        const dn = Math.abs(s.mx) < 0.7 && s.my > 0.45;
        if (stage === 0) { if (fwd) stage = 1; }
        else if (stage === 1) { if (df) stage = 2; }
        else if (stage === 2 && dn) return true;
      }
      return false;
    }

    useThrow() {
      if (this.move && !this.canCancel('basic')) return false;
      if (!this.onGround) return false;
      const d = this.opp ? Math.abs(this.opp.x - this.x) : 999;
      if (d > 96) {
        // whiff: tung tay hụt, vẫn có recovery
        this.startMove(Object.assign({}, this.throwMove, { reach: 20, dmg: 0, name: 'Chụp Hụt' }), 'throw');
        return false;
      }
      this.startMove(this.throwMove, 'throw');
      return true;
    }

    handleCommands(stage) {
      const c = this.cmd, ch = this.char;
      const p = c.press;

      // Hành động tấn công được ưu tiên, kể cả khi đang giữ nút đỡ
      // (trên mobile nút đỡ và hướng xuống dùng chung ngón cái).
      if (p.attack || p.s1 || p.s2 || p.s3 || p.ult) {
        this.blocking = false;
        if (this.state === 'block') this.state = 'idle';
        this.tryActions(p);
        if (this.move) return;
      }

      // chụp/ném: giữ ĐỠ + ĐÁNH khi áp sát
      if (c.block && p.attack) { this.useThrow(); return; }

      // đỡ / parry
      if (c.block) {
        if (this.state !== 'block') { this.state = 'block'; this.blockT = 0; }
        this.blocking = true;
        this.vx *= 0.8;
        return;
      } else {
        this.blocking = false;
        if (this.state === 'block') this.state = 'idle';
      }

      // nhảy
      if (p.jump && c.my > 0.45 && this.onGround && this.platformY !== null) {
        this.dropT = 0.22;
        this.onGround = false;
        this.y = this.platformY + 3;
        this.vy = 140;
        this.platformY = null;
        window.HA.FX.dust(this.x, this.y, 0, 5);
        return;
      }
      if (p.jump) {
        if (this.onGround) {
          this.vy = -ch.jump;
          this.onGround = false;
          this.state = 'jump';
          window.HA.FX.dust(this.x, FLOOR, 0, 6);
          window.HA.Audio && window.HA.Audio.sfx('jump');
        } else if (this.airJumps > 0) {
          this.airJumps--;
          this.vy = -ch.jump * 0.92;
          this.state = 'jump';
          window.HA.FX.ring(this.x, this.y - 30, 6, 46, ch.color, 0.28, 3);
          window.HA.Audio && window.HA.Audio.sfx('jump');
        }
      }

      // hướng phải đúng trước khi lướt, nếu không lướt có thể đi ngược lại địch
      if (this.opp && this.state !== 'dash') {
        const want = Math.abs(c.mx) > 0.3 ? Math.sign(c.mx)
          : (Math.abs(this.opp.x - this.x) > 8 ? Math.sign(this.opp.x - this.x) : this.facing);
        this.facing = want;
      }

      // dash / lướt
      if (p.dash && this.dashCd <= 0) {
        if (this.onGround) {
          this.vx = this.facing * 780;
          this.dashCd = 0.42;
          this.invuln = 0.09;
          this.state = 'dash';
          this.stateT = 0;
          window.HA.FX.dust(this.x, FLOOR, -this.facing, 8);
          window.HA.Audio && window.HA.Audio.sfx('dash');
        } else if (this.airDashes > 0) {
          this.airDashes--;
          this.vx = this.facing * 760; this.vy = Math.min(this.vy, -60);
          this.invuln = 0.1;
          this.dashCd = 0.5;
          window.HA.FX.ring(this.x, this.y - 40, 4, 40, ch.color, 0.24, 3);
          window.HA.Audio && window.HA.Audio.sfx('dash');
        }
      }

      // di chuyển ngang (có tính làm chậm)
      const slowK = this.status.slow > 0 ? Math.max(0.35, 1 - this.status.slowK) : 1;
      const spd = ch.speed * (1 + this.buffs.speed) * slowK;
      const accel = this.onGround ? 3000 : 1900;
      const target = c.mx * spd;
      if (Math.abs(c.mx) > 0.05) {
        this.vx += Math.sign(target - this.vx) * Math.min(Math.abs(target - this.vx), accel * (1 / 60));
        if (this.onGround && this.state !== 'dash') this.state = 'walk';
      } else if (this.onGround) {
        this.vx -= Math.sign(this.vx) * Math.min(Math.abs(this.vx), 2600 / 60);
        if (this.state === 'walk') this.state = 'idle';
      }

      // fast fall
      if (!this.onGround && c.my > 0.55 && this.vy > -100) this.vy += 2600 / 60;

      this.tryActions(p);
    }

    tryActions(p) {
      const ch = this.char;
      if (p.attack) {
        const dir = this.getMoveDir(p.attackDir);
        if (dir !== 'n') {
          this.stringIndex = 0;
          this.startMove(this.basic[dir] || this.basic.n, 'basic');
          return;
        }
        // bấm liên tục -> đi dần các nhịp 1→5; trượt/quá giờ thì về nhịp 1
        const chain = this.stringT > 0 && this.stringHit;
        const idx = chain ? Math.min(5, this.stringIndex) : 0;
        if (this.startMove(this.basicString[idx], 'string')) {
          this.stringIndex = idx >= 5 ? 0 : idx + 1;
          this.stringHit = false;
          this.stringT = idx >= 5 ? 0 : 1.1;
          this.stringBufferT = 0;
        } else this.stringBufferT = 8;
        return;
      }
      if (p.s1) { this.useSkill(0, p.s1Dir); return; }
      if (p.s2) { this.useSkill(1, p.s2Dir); return; }
      if (p.s3) { this.useSkill(2, p.s3Dir); return; }
      if (p.throw) { this.useThrow(); return; }
      if (p.ult) { this.useUlt(p.ultDir); return; }
      if (p.combo) { this.useCombo(); return; }
    }

    useCombo() {
      if (this.cds.COMBO > 0 || this.energy < 40) return;
      if (this.move && !this.canCancel('combo')) return;
      this.energy -= 40;
      this.cds.COMBO = 8;
      this.startMove(this.comboMove, 'combo');
      window.HA.Audio && window.HA.Audio.sfx('ult');
    }

    useSkill(i, dirKey, motion) {
      const s = this.char.skills[i];
      if (!s) return;
      if (this.move && !this.canCancel('skill')) return;
      if (this.cds[s.id] > 0) return;
      const d = dirKey || 'n';
      const m = s.variants[d] || s.variants.n;
      if (!m) return;
      if (this.energy < (m.cost || s.cost || 0)) return;
      this.energy -= (m.cost || s.cost || 0);
      this.cds[s.id] = (m.cd || s.cd || 0) + (m.startup + m.active + m.recovery) / 60;
      this.skillIndex = i;
      if (this.startMove(m, 'skill')) {
        if (motion) {
          window.HA.FX.text(this.x, this.y - 168, 'KỸ THUẬT!', '#ffd75e', 19, -70);
          window.HA.FX.ring(this.x, this.y - 66, 10, 78, this.char.color, 0.3, 4);
          window.HA.FX.ghost(this.snapshot());
          this.energy = Math.min(100, this.energy + 4);
          this.hist.length = 0;
        }
      }
    }

    useUlt(dirKey) {
      const u = this.char.ult;
      if (this.cds.ULT > 0 || this.energy < u.cost) return;
      if (this.move && !this.canCancel('ult')) return;
      const d = dirKey || 'n';
      const m = u.variants[d] || u.variants.n;
      this.energy -= u.cost;
      this.cds.ULT = 1.2;
      this.startMove(m, 'ult');
      window.HA.Audio && window.HA.Audio.sfx('ult');
    }

    startMove(m, kind) {
      kind = kind || 'basic';
      const cancelled = !!this.move && this.canCancel(kind);
      if (this.move && !cancelled) return false;
      if (cancelled) {
        this.chainCount++;
        this.energy = Math.min(100, this.energy + 4);
        window.HA.FX.text(this.x, this.y - 165, 'CHAIN x' + this.chainCount, '#ffd75e', 17, -60);
        window.HA.FX.ring(this.x, this.y - 70, 10, 72, this.char.color, 0.26, 3);
        window.HA.FX.ghost(this.snapshot());
      } else this.chainCount = 0;
      this.move = m;
      this.moveKind = kind;
      this.moveFrame = 0;
      this.hitTargets.clear();
      this.hitConfirmed = false;
      this._actFor = null;
      this.state = 'attack';
      this.stateT = 0;
      if (m.selfDmg) { this.hp = Math.max(1, this.hp - m.selfDmg); window.HA.FX.text(this.x, this.y - 130, '-' + m.selfDmg, '#ff5c85', 18); }
      if (m.teleportBehind && this.opp) {
        const half = 900;
        const dest = Math.max(-half, Math.min(half, this.opp.x + (this.opp.x > this.x ? -62 : 62)));
        window.HA.FX.ghost(this.snapshot());
        this.x = dest;
        this.facing = this.opp.x > this.x ? 1 : -1;
        window.HA.FX.burst(this.x, this.y - 60, this.char.color, 0.9, 16);
        window.HA.Audio && window.HA.Audio.sfx('teleport');
      }
      if (m.teleport) {
        const tx = this.x + this.facing * m.teleport;
        window.HA.FX.ghost(this.snapshot());
        this.x = tx;
        window.HA.FX.burst(this.x, this.y - 60, this.char.color, 0.7, 12);
        window.HA.Audio && window.HA.Audio.sfx('teleport');
      }
      if (m.moveX) this.vx = this.facing * Math.abs(m.moveX);
      if (m.moveY) { this.vy = m.moveY > 0 ? m.moveY : m.moveY; this.onGround = false; }
      if (m.invuln) this.invuln = Math.max(this.invuln, (m.startup + m.active) / 60);
      if (m.armor) this.armor = Math.max(this.armor, (m.startup + m.active) / 60);
      window.HA.Audio && window.HA.Audio.sfx(m.sfx || 'slash');
      return true;
    }

    canCancel(nextKind) {
      if (!this.move) return true;
      const m = this.move;
      // chuỗi đánh thường tự nối khi có hitconfirm
      if (this.moveKind === 'string' && this.stringHit && this.moveFrame > m.startup + m.active * 0.4) return true;
      if (!this.hitConfirmed) return false;
      if (this.moveFrame <= m.startup + m.active * 0.5) return false;
      // finisher không cancel
      if (this.moveKind === 'ult' || this.moveKind === 'combo') return false;
      // mọi đòn đã trúng đều có thể nối sang skill / ult / combo
      return nextKind === 'skill' || nextKind === 'ult' || nextKind === 'combo' || nextKind === 'string' || nextKind === 'basic';
    }

    // ---------- vật lý ----------
    physics(dt, stage) {
      this.vy += GRAV * dt;
      if (this.vy > MAXFALL) this.vy = MAXFALL;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      const half = (stage.width || 1800) / 2 - 40;
      if (this.x < -half) {
        this.x = -half;
        if (Math.abs(this.vx) > 420 && this.hitstun > 0) this.wallBounce(stage);
        else this.vx = Math.abs(this.vx) * 0.2;
      }
      if (this.x > half) {
        this.x = half;
        if (Math.abs(this.vx) > 420 && this.hitstun > 0) this.wallBounce(stage);
        else this.vx = -Math.abs(this.vx) * 0.2;
      }

      if (this.dropT > 0) this.dropT -= dt;

      let landY = this.y >= FLOOR ? FLOOR : null;
      if (this.vy > 0 && this.dropT <= 0 && stage.platforms) {
        const prevY = this.y - this.vy * dt;
        for (const pf of stage.platforms) {
          if (this.x < pf.x - pf.w / 2 - 8 || this.x > pf.x + pf.w / 2 + 8) continue;
          if (prevY <= pf.y + 2 && this.y >= pf.y) {
            landY = landY === FLOOR ? pf.y : Math.min(landY, pf.y);
          }
        }
      }
      if (landY !== null) {
        if (!this.onGround || this.platformY !== landY) {
          const impact = this.vy;
          this.onGround = true;
          this.vy = 0;
          this.platformY = landY === FLOOR ? null : landY;
          this.airJumps = this.char.airJumps;
          this.airDashes = this.char.airDashes;
          if (this.state === 'jump' || this.state === 'fall') this.state = 'idle';
          if (impact > 500) {
            this.squash = Math.min(0.55, impact / 2200);
            window.HA.FX.dust(this.x, landY, 0, Math.min(14, impact / 90));
            window.HA.FX.ring(this.x, landY, 6, 40, this.char.color, 0.22, 2);
            window.HA.Audio && window.HA.Audio.sfx('heavy');
          }
        }
        this.y = landY;
        if (this.vy > 0) this.vy = 0;
      } else {
        if (this.onGround) this.platformY = null;
        this.onGround = false;
        if (this.state === 'walk' || this.state === 'idle') this.state = 'fall';
      }

      if (this.state === 'dash') {
        this.stateT += dt;
        if (this.stateT > 0.18) { this.state = this.onGround ? 'idle' : 'fall'; this.vx *= 0.5; }
        this.trailT += dt;
        if (this.trailT > 0.03) {
          this.trailT = 0;
          window.HA.FX.trail(this.x - this.facing * 10, this.y - 60, this.char.color, 6);
          if (Math.abs(this.vx) > 420) window.HA.FX.speedline(this.x - this.facing * 18, this.y - 62, -this.facing, this.char.color);
        }
      }

      if (!this.onGround && Math.abs(this.vx) > 300) {
        this.trailT += dt;
        if (this.trailT > 0.045) {
          this.trailT = 0;
          if (this.moveKind === 'ult' || this.state === 'dash') window.HA.FX.ghost(this.snapshot());
          else window.HA.FX.trail(this.x - this.facing * 8, this.y - 58, this.char.color, 4);
        }
      }
    }

    wallBounce(stage) {
      this.vx *= -0.55;
      this.vy = Math.min(this.vy, -260);
      this.hitstun = Math.max(this.hitstun, 0.35);
      window.HA.FX.burst(this.x, this.y - 60, this.char.color, 0.9, 14);
      window.HA.FX.shake(9);
      window.HA.FX.flash(0.12, '#ffffff');
      window.HA.Audio && window.HA.Audio.sfx('heavy');
    }

    // ---------- nhận đòn ----------
    takeHit(m, attacker, contact) {
      if (this.dead) return { type: 'miss' };
      if (this.invuln > 0 || this.buffs.dodge > 0) {
        window.HA.FX.text(this.x, this.y - 120, 'NÉ', '#9fe8ff', 18);
        return { type: 'miss' };
      }
      const facingAttacker = (attacker.x > this.x ? 1 : -1) === this.facing;
      const isBlocking = this.blocking && facingAttacker && !m.unblockable;
      const parry = isBlocking && this.blockT < 0.13 + (this.char.parryBonus || 0);

      if (parry) {
        this.blockT = 1;
        window.HA.FX.parry(contact.x, contact.y);
        window.HA.Audio && window.HA.Audio.sfx('parry');
        this.energy = Math.min(100, this.energy + 16);
        attacker.energy = Math.min(100, attacker.energy + 6);
        this.stats.parried++;
        return { type: 'parry' };
      }

      let dmg = (m.dmg || 0) * (this.char.defMul || 1);
      if (this.buffs.shield > 0) dmg *= 0.55;
      if (isBlocking) {
        dmg *= 0.12;
        this.blockstun = Math.max(this.blockstun, (m.hitstun || 14) / 60 * 0.5);
        this.hp = Math.max(0, this.hp - dmg);
        this.vx = Math.sign(this.x - attacker.x) * 120;
        this.stats.blocked++;
        window.HA.FX.blockHit(contact.x, contact.y, this.char.color);
        window.HA.Audio && window.HA.Audio.sfx('block');
        if (this.hp <= 0) this.die();
        return { type: 'block', dmg };
      }

      // scaling combo
      attacker.combo++;
      attacker.comboT = 1.6;
      attacker.maxCombo = Math.max(attacker.maxCombo, attacker.combo);
      const scale = Math.max(0.35, Math.pow(0.88, Math.max(0, attacker.combo - 1)));
      dmg *= scale;
      if (attacker.buffs.atk > 0) dmg *= 1 + attacker.buffs.atk;

      this.hp = Math.max(0, this.hp - dmg);
      this.flash = 1;
      this.hitstun = (m.hitstun || 14) / 60;
      this.blocking = false;
      this.move = null;
      this.state = 'hitstun';
      const dir = Math.sign(this.x - attacker.x) || attacker.facing;
      // phản ứng cơ thể: giật người + ép dập theo hướng đòn
      this.recoilX = dir * 0.55;
      this.recoilT = 0.4;
      this.squash = 0.85;
      const kbx = (m.kbx || 150) * (1 / Math.max(0.6, this.char.weight)) * (1 - (this.char.kbResist || 0));
      this.vx = attacker.char.pull ? -dir * kbx * attacker.char.pull : dir * kbx;
      if (attacker.char.healOnHit) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + attacker.char.healOnHit);
        window.HA.FX.text(attacker.x, attacker.y - 140, '+' + attacker.char.healOnHit, '#8dffb0', 15);
      }
      if (m.kby) { this.vy = m.kby; this.onGround = false; }
      if (m.launcher) { this.vy = Math.min(m.kby || -400, -400); this.onGround = false; this.hitstun = Math.max(this.hitstun, 0.42); }
      if (m.knockdown) { this.state = 'knockdown'; this.stateT = 0; this.hitstun = Math.max(this.hitstun, 0.5); }

      if (m.burn) { this.status.burn = 2.4; this.status.burnDps = dmg * m.burn / 2.4; this.status.burnSrc = attacker; window.HA.FX.text(this.x, this.y - 150, 'THIÊU ĐỐT', '#ff9a3c', 14); }
      if (m.slow) { this.status.slow = m.slowTime || 1.2; this.status.slowK = m.slow; window.HA.FX.text(this.x, this.y - 150, 'CHẬM', '#a8e2ff', 14); }

      if (m.lifesteal) {
        const heal = dmg * m.lifesteal;
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        window.HA.FX.text(attacker.x, attacker.y - 140, '+' + Math.round(heal), '#ff85a3', 16);
      }
      if (m.heal) attacker.hp = Math.min(attacker.maxHp, attacker.hp + m.heal);

      attacker.dmgDealt += dmg;
      attacker.energy = Math.min(100, attacker.energy + dmg * 0.14);
      this.energy = Math.min(100, this.energy + dmg * 0.07);

      if (this.hp <= 0) this.die();
      return { type: 'hit', dmg, scale };
    }

    die() {
      this.dead = true;
      this.koT = 0;
      this.state = 'dead';
      this.vy = -320;
      this.vx = -this.facing * 240;
      this.move = null;
    }

    // ---------- pose ----------
    buildPose() {
      const c = this.char;
      let base;
      const t = this.animT;
      if (this.state === 'attack' && this.move) {
        const keys = POSES[this.move.pose] || POSES.slashH;
        const m = this.move, s = m.startup, a = m.active, r = m.recovery;
        let tt;
        if (this.moveFrame < s) tt = (this.moveFrame / Math.max(1, s)) * 0.34;
        else if (this.moveFrame < s + a) tt = 0.34 + ((this.moveFrame - s) / Math.max(1, a)) * 0.26;
        else tt = 0.6 + ((this.moveFrame - s - a) / Math.max(1, r)) * 0.4;
        base = samplePose(keys, Math.min(1, tt));
      } else if (this.state === 'block') {
        base = samplePose(POSES.guard, 0.5 + Math.sin(t * 8) * 0.5);
      } else if (this.state === 'hitstun') {
        base = {
          lean: -0.4 + this.recoilX * 0.75,
          aF: [-0.8 + this.recoilX * 0.5, 0.6], aB: [-1.0, 0.5],
          lF: [-0.3 + this.recoilX * 0.3, 0.3], lB: [0.35, 0.2],
          hip: 60 - this.squash * 8
        };
      } else if (this.state === 'knockdown' || this.state === 'dead') {
        base = { lean: -0.6, aF: [-1.2, 0.2], aB: [-1.4, 0.1], lF: [0.6, 0.3], lB: [0.4, 0.5], hip: 40 };
      } else if (this.state === 'jump' || this.state === 'fall') {
        const rising = this.vy < 0;
        base = {
          lean: rising ? 0.22 : -0.1,
          aF: rising ? [2.1, 0.4] : [0.9, 0.7],
          aB: rising ? [1.6, 0.6] : [0.2, 0.7],
          lF: rising ? [0.85, 0.9] : [0.35, 0.5],
          lB: rising ? [-0.2, 1.2] : [-0.45, 0.35],
          hip: 62
        };
      } else if (this.state === 'dash') {
        base = samplePose(POSES.dash, 0.5);
      } else if (this.state === 'walk') {
        const sp = Math.min(1, Math.abs(this.vx) / c.speed);
        const ph = t * (8 + sp * 6);
        base = {
          lean: 0.1 + sp * 0.16,
          aF: [-Math.sin(ph) * 0.7, 0.5 + sp * 0.2],
          aB: [Math.sin(ph) * 0.7, 0.5 + sp * 0.2],
          lF: [Math.sin(ph) * 0.55, Math.max(0, -Math.sin(ph)) * 0.7],
          lB: [-Math.sin(ph) * 0.55, Math.max(0, Math.sin(ph)) * 0.7],
          hip: 62 + Math.sin(ph * 2) * 1.6
        };
      } else if (this.state === 'getup') {
        base = { lean: 0.3, aF: [0.6, 0.8], aB: [0.4, 0.9], lF: [0.7, 0.8], lB: [-0.2, 0.9], hip: 44 };
      } else {
        const br = Math.sin(t * 2.2);
        base = {
          lean: 0.05 + br * 0.02 + this.recoilX * 0.3,
          aF: [0.12 + br * 0.06, 0.42 + br * 0.06], aB: [-0.1 - br * 0.06, 0.38],
          lF: [0.18 + br * 0.02, 0.05], lB: [-0.22 - br * 0.02, 0.09],
          hip: 62 + br * 1.6 - this.squash * 4
        };
      }
      if (this.state === 'attack' && this.move && (this.move.type === 'aoe' || this.move.type === 'field' || this.move.type === 'buff')) {
        base.hip = (base.hip || 62) + Math.sin(t * 30) * 1.2;
      }
      return base;
    }

    snapshot() {
      return { x: this.x, y: this.y, facing: this.facing, charId: this.charId, pose: this.buildPose(), color: this.char.color };
    }

    // ---------- render ----------
    draw(ctx, alpha, simple) {
      const p = this.buildPose();
      const c = this.char;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(this.facing, 1);
      if (this.squash > 0.01) ctx.scale(1 + this.squash * 0.16, 1 - this.squash * 0.18);
      if (this.state === 'knockdown' || (this.state === 'dead' && this.koT > 0.25)) {
        ctx.rotate(-Math.PI / 2 * 0.86);
        ctx.translate(-6, -18);
      }
      if (this.buffs.dodge > 0) ctx.globalAlpha = 0.4;
      drawSkeleton(ctx, p, c, {
        alpha: alpha === undefined ? 1 : alpha,
        flash: this.flash,
        blocking: this.blocking,
        state: this.state,
        t: this.animT,
        dead: this.dead,
        shield: this.buffs.shield > 0,
        counter: this.buffs.counter > 0,
        vx: this.vx, vy: this.vy, onGround: this.onGround,
        weaponId: this.weaponId,
        simple: !!simple
      });
      ctx.restore();

      // aura khi có buff
      if (this.buffs.shield > 0 || this.buffs.atk > 0) {
        const k = Math.min(1, this.buffs.time);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.16 * k;
        const g = ctx.createRadialGradient(this.x, this.y - 60, 6, this.x, this.y - 60, 92);
        g.addColorStop(0, c.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(this.x, this.y - 60, 92, 0, 6.283); ctx.fill();
        ctx.restore();
      }
    }
  }

  // ---------- vẽ nhân vật: vector sprite nhiều lớp ----------
  const ARCH_LOOK = {
    kiem:  { sw: 14.8, ww: 9.2,  chest: 0.94, head: 1.00, leg: 6.8, arm: 5.4, hipW: 9.0, pad: 0.92, boot: 1.05, coat: 1.00 },
    quyen: { sw: 17.4, ww: 11.0, chest: 1.12, head: 1.04, leg: 7.9, arm: 6.6, hipW: 10.6, pad: 1.30, boot: 1.18, coat: 0.70 },
    dao:   { sw: 13.6, ww: 8.2,  chest: 0.88, head: 0.98, leg: 6.5, arm: 5.2, hipW: 8.2, pad: 0.78, boot: 1.0, coat: 1.05 },
    cung:  { sw: 14.0, ww: 8.6,  chest: 0.90, head: 1.00, leg: 6.7, arm: 5.3, hipW: 8.6, pad: 0.86, boot: 1.04, coat: 0.95 },
    phap:  { sw: 15.2, ww: 9.8,  chest: 1.00, head: 1.01, leg: 6.8, arm: 5.4, hipW: 9.4, pad: 0.96, boot: 1.02, coat: 1.22 },
    liem:  { sw: 14.8, ww: 8.8,  chest: 0.94, head: 1.00, leg: 6.9, arm: 5.6, hipW: 8.8, pad: 1.0, boot: 1.06, coat: 1.16 }
  };

  const _mixCache = new Map();
  function lighten(hex, k) {
    const key = hex + ':' + k;
    let v = _mixCache.get(key);
    if (v) return v;
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * (1 - k) + 255 * k));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * (1 - k) + 255 * k));
    const b = Math.min(255, Math.round((n & 255) * (1 - k) + 255 * k));
    v = '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
    if (_mixCache.size < 400) _mixCache.set(key, v);
    return v;
  }

  // một đốt chi: dày ở gốc, thon ở đầu (1 fill + 1 viền + 1 khớp)
  function seg(ctx, a, b, w1, w2, fill, stroke, lw, hi) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * w1, a.y + ny * w1);
    ctx.lineTo(b.x + nx * w2, b.y + ny * w2);
    ctx.lineTo(b.x - nx * w2, b.y - ny * w2);
    ctx.lineTo(a.x - nx * w1, a.y - ny * w1);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.25; ctx.stroke(); }
    // khớp gần: che khe khi gập
    ctx.beginPath(); ctx.arc(a.x, a.y, w1, 0, 6.283); ctx.fill();
    if (hi) {
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = Math.max(1.1, w1 * 0.36);
      ctx.beginPath();
      ctx.moveTo(a.x + nx * w1 * 0.42, a.y + ny * w1 * 0.42);
      ctx.lineTo(b.x + nx * w2 * 0.42, b.y + ny * w2 * 0.42);
      ctx.stroke();
    }
  }

  function polyPath(ctx, pts, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.2; ctx.stroke(); }
  }

  function drawHead(ctx, c, head, R, alpha, o, cols) {
    const t = o.t || 0;
    const rim = cols.rim, rim2 = cols.plate, rim3 = cols.dark, skin = cols.skin, eye = c.eye || cols.rim;
    const arch = c.arch;
    const sway = Math.sin(t * 2.4) * R * 0.06 + Math.max(-1, Math.min(1, (o.vx || 0) / 700)) * R * 0.16;

    ctx.save();
    ctx.globalAlpha = alpha;

    // tóc sau / mũ trùm
    ctx.fillStyle = rim3; ctx.strokeStyle = rim; ctx.lineWidth = 1.2;
    if (arch === 'dao') {
      ctx.beginPath();
      ctx.moveTo(head.x - R * 0.45, head.y - R * 0.72);
      ctx.quadraticCurveTo(head.x - R * 2.1 + sway, head.y - R * 0.1, head.x - R * 2.5 + sway, head.y + R * 1.5);
      ctx.quadraticCurveTo(head.x - R * 1.3, head.y + R * 0.55, head.x - R * 0.3, head.y + R * 0.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (arch === 'phap' || arch === 'liem') {
      const len = arch === 'liem' ? R * 2.4 : R * 1.9;
      ctx.beginPath();
      ctx.moveTo(head.x - R * 0.92, head.y - R * 0.28);
      ctx.quadraticCurveTo(head.x - R * 1.45 + sway, head.y + len * 0.55, head.x - R * 1.05 + sway, head.y + len);
      ctx.lineTo(head.x + R * 0.9, head.y + len * 0.9);
      ctx.quadraticCurveTo(head.x + R * 1.15, head.y + R * 0.35, head.x + R * 0.88, head.y - R * 0.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (arch === 'cung') {
      ctx.beginPath();
      ctx.moveTo(head.x - R * 1.2, head.y + R * 0.55);
      ctx.quadraticCurveTo(head.x - R * 1.35, head.y - R * 1.55, head.x, head.y - R * 1.38);
      ctx.quadraticCurveTo(head.x + R * 1.35, head.y - R * 1.55, head.x + R * 1.2, head.y + R * 0.45);
      ctx.lineTo(head.x + R * 0.55, head.y + R * 0.05);
      ctx.lineTo(head.x - R * 0.55, head.y + R * 0.05);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // cổ
    ctx.strokeStyle = skin; ctx.lineWidth = 5.2;
    ctx.beginPath(); ctx.moveTo(head.x, head.y + R * 0.9); ctx.lineTo(head.x - Math.sin(0) * 2, head.y + R * 1.55); ctx.stroke();

    // hộp sọ + hàm
    ctx.beginPath();
    ctx.moveTo(head.x - R * 0.9, head.y - R * 0.08);
    ctx.bezierCurveTo(head.x - R * 0.96, head.y - R * 1.12, head.x + R * 0.96, head.y - R * 1.12, head.x + R * 0.9, head.y - R * 0.08);
    ctx.bezierCurveTo(head.x + R * 0.84, head.y + R * 0.72, head.x + R * 0.38, head.y + R * 1.06, head.x, head.y + R * 1.1);
    ctx.bezierCurveTo(head.x - R * 0.38, head.y + R * 1.06, head.x - R * 0.84, head.y + R * 0.72, head.x - R * 0.9, head.y - R * 0.08);
    ctx.closePath();
    ctx.fillStyle = skin; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.9; ctx.stroke();

    // tóc mái
    ctx.fillStyle = rim3; ctx.strokeStyle = rim; ctx.lineWidth = 1.1;
    if (arch === 'quyen') {
      for (let i = 0; i < 4; i++) {
        const a = -0.85 + i * 0.42;
        ctx.beginPath();
        ctx.moveTo(head.x + Math.sin(a) * R * 0.5, head.y - R * 0.82);
        ctx.lineTo(head.x + Math.sin(a) * R * 1.08 - R * 0.22, head.y - R * 1.16 - (i % 2) * R * 0.08);
        ctx.lineTo(head.x + Math.sin(a + 0.3) * R * 0.78, head.y - R * 0.58);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      const n = arch === 'dao' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const a = -0.8 + i * (1.35 / Math.max(1, n - 1));
        const len = R * (arch === 'phap' ? 0.78 : 0.6);
        ctx.beginPath();
        ctx.moveTo(head.x + Math.sin(a) * R * 0.5, head.y - R * 0.9);
        ctx.quadraticCurveTo(
          head.x + Math.sin(a) * (R + len) + R * 0.2, head.y - R * 0.75,
          head.x + Math.sin(a + 0.3) * (R + len * 0.5) + R * 0.55, head.y - R * 0.15
        );
        ctx.lineTo(head.x + Math.sin(a + 0.3) * R * 0.75, head.y - R * 0.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }

    // băng đô / vương miện
    if (arch === 'kiem' || arch === 'phap') {
      ctx.strokeStyle = rim; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(head.x - R * 0.95, head.y - R * 0.35); ctx.lineTo(head.x + R * 0.95, head.y - R * 0.42); ctx.stroke();
      if (arch === 'kiem') {
        ctx.strokeStyle = rim2; ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(head.x - R * 0.95, head.y - R * 0.35);
        ctx.quadraticCurveTo(head.x - R * 1.35, head.y + R * 0.15 + sway * 2, head.x - R * 1.62, head.y + R * 0.75 + sway * 3);
        ctx.stroke();
      } else {
        ctx.fillStyle = rim;
        ctx.beginPath(); ctx.arc(head.x, head.y - R * 0.9, 2.6, 0, 6.283); ctx.fill();
      }
    }

    // mặt nạ nửa dưới
    if (arch === 'liem' || arch === 'dao' || arch === 'cung') {
      polyPath(ctx, [
        [head.x - R * 0.72, head.y + R * 0.22],
        [head.x + R * 0.76, head.y + R * 0.12],
        [head.x + R * 0.6, head.y + R * 0.62],
        [head.x - R * 0.55, head.y + R * 0.66]
      ], rim2, rim, 1.1);
    }

    // tóc phủ đỉnh đầu
    ctx.beginPath();
    ctx.moveTo(head.x - R * 0.97, head.y + R * 0.05);
    ctx.quadraticCurveTo(head.x - R * 1.06, head.y - R * 1.16, head.x, head.y - R * 1.2);
    ctx.quadraticCurveTo(head.x + R * 1.06, head.y - R * 1.16, head.x + R * 0.94, head.y - R * 0.05);
    ctx.lineTo(head.x + R * 0.5, head.y - R * 0.5);
    ctx.quadraticCurveTo(head.x - R * 0.05, head.y - R * 0.72, head.x - R * 0.62, head.y - R * 0.44);
    ctx.closePath();
    ctx.fillStyle = rim3; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.stroke();

    // kính/visior + khẩu trang
    if (!cols.hot) {
      ctx.beginPath();
      ctx.moveTo(head.x + R * 0.02, head.y - R * 0.3);
      ctx.lineTo(head.x + R * 0.94, head.y - R * 0.24);
      ctx.lineTo(head.x + R * 0.88, head.y + R * 0.08);
      ctx.lineTo(head.x + R * 0.06, head.y + R * 0.02);
      ctx.closePath();
      ctx.fillStyle = lighten(c.color2, 0.10); ctx.fill();
      ctx.strokeStyle = rim; ctx.lineWidth = 1.0; ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(head.x + R * 0.1, head.y + R * 0.12);
      ctx.lineTo(head.x + R * 0.9, head.y + R * 0.06);
      ctx.quadraticCurveTo(head.x + R * 0.76, head.y + R * 0.8, head.x + R * 0.08, head.y + R * 0.96);
      ctx.closePath();
      ctx.fillStyle = lighten(c.color2, 0.16); ctx.fill();
      ctx.strokeStyle = rim; ctx.lineWidth = 1.0; ctx.stroke();
      ctx.strokeStyle = rim; ctx.globalAlpha = alpha * 0.45; ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(head.x + R * 0.3, head.y + R * 0.45);
      ctx.lineTo(head.x + R * 0.72, head.y + R * 0.38);
      ctx.stroke();
      ctx.globalAlpha = alpha;
    }

    // mắt phát sáng
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.34;
    const eg = ctx.createRadialGradient(head.x + R * 0.64, head.y - R * 0.12, 1, head.x + R * 0.64, head.y - R * 0.12, R * 0.34);
    eg.addColorStop(0, eye); eg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(head.x + R * 0.64, head.y - R * 0.12, R * 0.34, 0, 6.283); ctx.fill();
    ctx.restore();

    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.ellipse(head.x + R * 0.62, head.y - R * 0.12, R * 0.3, R * 0.13, -0.22, 0, 6.283);
    ctx.fill();

    ctx.restore();
  }

  function drawSkeleton(ctx, p, c, o) {
    o = o || {};
    const build = c.build || 1;
    const L = ARCH_LOOK[c.arch] || ARCH_LOOK.kiem;
    const hip = { x: 0, y: -p.hip };
    const torso = 44 * build;
    const shoulder = { x: hip.x + Math.sin(p.lean) * torso, y: hip.y - Math.cos(p.lean) * torso };
    const headR = 10.4 * (0.92 + build * 0.12) * L.head;
    const neck = headR + 9.0;
    const head = { x: shoulder.x + Math.sin(p.lean) * neck, y: shoulder.y - Math.cos(p.lean) * neck };

    const thigh = 30 * build, shin = 28.5 * build;
    const upArm = 23 * build, foreArm = 23 * build;

    const kneeB = { x: hip.x + Math.sin(p.lB[0]) * thigh, y: hip.y + Math.cos(p.lB[0]) * thigh };
    const footB = { x: kneeB.x + Math.sin(p.lB[0] + p.lB[1]) * shin, y: kneeB.y + Math.cos(p.lB[0] + p.lB[1]) * shin };
    const kneeF = { x: hip.x + Math.sin(p.lF[0]) * thigh, y: hip.y + Math.cos(p.lF[0]) * thigh };
    const footF = { x: kneeF.x + Math.sin(p.lF[0] + p.lF[1]) * shin, y: kneeF.y + Math.cos(p.lF[0] + p.lF[1]) * shin };

    const elbowB = { x: shoulder.x + Math.sin(p.aB[0]) * upArm, y: shoulder.y + Math.cos(p.aB[0]) * upArm };
    const handB = { x: elbowB.x + Math.sin(p.aB[0] + p.aB[1]) * foreArm, y: elbowB.y + Math.cos(p.aB[0] + p.aB[1]) * foreArm };
    const elbowF = { x: shoulder.x + Math.sin(p.aF[0]) * upArm, y: shoulder.y + Math.cos(p.aF[0]) * upArm };
    const handF = { x: elbowF.x + Math.sin(p.aF[0] + p.aF[1]) * foreArm, y: elbowF.y + Math.cos(p.aF[0] + p.aF[1]) * foreArm };

    const alpha = o.alpha === undefined ? 1 : o.alpha;
    const flash = o.flash > 0 ? Math.min(1, o.flash) : 0;
    const hot = flash > 0.66;
    const rim = hot ? '#ffffff' : c.color;
    const rim2 = hot ? lighten(c.color, 0.55) : lighten(c.color2, 0.44);
    const rim3 = hot ? lighten(c.color, 0.35) : lighten(c.color2, 0.06);
    const skin = hot ? lighten(c.color, 0.42) : '#1a2130';
    const cols = { rim, plate: rim2, dark: rim3, skin, hot };
    const legW = L.leg * build, armW = L.arm * build;
    const t = o.t || 0;
    const flow = Math.max(-1, Math.min(1, (o.vx || 0) / 700));
    const sway = Math.sin(t * 2.6) * 1.1 + flow * 8;

    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // chế độ phản chiếu: silhouette rút gọn cho nhẹ
    if (o.simple) {
      const fc = c.color;
      seg(ctx, hip, kneeB, legW, legW * 0.7, fc, null);
      seg(ctx, kneeB, footB, legW * 0.7, legW * 0.5, fc, null);
      seg(ctx, hip, kneeF, legW, legW * 0.7, fc, null);
      seg(ctx, kneeF, footF, legW * 0.7, legW * 0.5, fc, null);
      seg(ctx, shoulder, elbowB, armW, armW * 0.7, fc, null);
      seg(ctx, elbowB, handB, armW * 0.7, armW * 0.5, fc, null);
      seg(ctx, shoulder, elbowF, armW, armW * 0.7, fc, null);
      seg(ctx, elbowF, handF, armW * 0.7, armW * 0.5, fc, null);
      ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(shoulder.x, shoulder.y);
      ctx.strokeStyle = fc; ctx.lineWidth = legW * 2.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(head.x, head.y, headR * 0.9, 0, 6.283);
      ctx.fillStyle = fc; ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }

    // 1. áo choàng sau lưng
    drawCloth(ctx, c, p, o, shoulder, hip);

    // 2. tay sau (ống tay + bó tay + găng)
    seg(ctx, shoulder, elbowB, armW * 1.02, armW * 0.8, rim3, rim, 1.15);
    seg(ctx, elbowB, handB, armW * 0.86, armW * 0.62, skin, rim, 1.1);
    ctx.fillStyle = rim3;
    ctx.beginPath(); ctx.arc(elbowB.x, elbowB.y, armW * 0.72, 0, 6.283); ctx.fill();
    ctx.fillStyle = rim2;
    ctx.beginPath(); ctx.arc(handB.x, handB.y, armW * 0.74, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.1; ctx.stroke();

    // 3. chân sau (quần + bó chân + giày)
    seg(ctx, hip, kneeB, legW * 1.15, legW * 0.86, skin, rim, 1.2);
    seg(ctx, kneeB, footB, legW * 0.86, legW * 0.6, rim3, rim, 1.15);
    ctx.fillStyle = rim2;
    ctx.beginPath(); ctx.ellipse(footB.x + 2.5, footB.y - 1.4, 7.0 * L.boot, 3.4 * L.boot, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.1; ctx.stroke();

    // 4. chân trước
    seg(ctx, hip, kneeF, legW * 1.2, legW * 0.9, skin, rim, 1.3, true);
    seg(ctx, kneeF, footF, legW * 0.9, legW * 0.62, rim3, rim, 1.3, true);
    ctx.fillStyle = rim2;
    ctx.beginPath(); ctx.ellipse(kneeF.x, kneeF.y, legW * 0.8, legW * 0.62, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(footF.x + 3.2, footF.y - 1.6, 7.6 * L.boot, 3.7 * L.boot, 0, 0, 6.283);
    ctx.fillStyle = rim2; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.stroke();

    // 5. thân: eo → ngực → vai
    const dxT = shoulder.x - hip.x, dyT = shoulder.y - hip.y;
    const lenT = Math.hypot(dxT, dyT) || 1;
    const nx = -dyT / lenT, ny = dxT / lenT;
    const hipW = L.hipW * build, shW = L.sw * build;
    ctx.beginPath();
    ctx.moveTo(hip.x - nx * hipW, hip.y - ny * hipW);
    ctx.quadraticCurveTo(
      hip.x + dxT * 0.38 - nx * (hipW + (shW - hipW) * 0.95),
      hip.y + dyT * 0.38 - ny * (hipW + (shW - hipW) * 0.95),
      shoulder.x - nx * shW, shoulder.y - ny * shW
    );
    ctx.quadraticCurveTo(shoulder.x + nx * shW * 0.2, shoulder.y - ny * shW * 0.2 - 4, shoulder.x + nx * shW, shoulder.y + ny * shW);
    ctx.quadraticCurveTo(
      hip.x + dxT * 0.38 + nx * (hipW + (shW - hipW) * 0.95),
      hip.y + dyT * 0.38 + ny * (hipW + (shW - hipW) * 0.95),
      hip.x + nx * hipW, hip.y + ny * hipW
    );
    ctx.closePath();
    ctx.fillStyle = skin; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.6; ctx.stroke();

    // vệt sáng khối trụ
    ctx.strokeStyle = 'rgba(255,255,255,.09)';
    ctx.lineWidth = hipW * 0.55;
    ctx.beginPath();
    ctx.moveTo(hip.x + nx * hipW * 0.45, hip.y + ny * hipW * 0.45);
    ctx.lineTo(shoulder.x + nx * shW * 0.45, shoulder.y + ny * shW * 0.45);
    ctx.stroke();

    // 6. áo khoác / vạt áo phủ hông
    const hemY = hip.y - 2;
    const hemW = shW * 0.98;
    const hemSway = sway * 0.35;
    ctx.beginPath();
    ctx.moveTo(shoulder.x - nx * shW * 0.92, shoulder.y + 2);
    ctx.lineTo(shoulder.x + nx * shW * 0.92, shoulder.y + 2);
    ctx.quadraticCurveTo(hip.x + hemW * 0.95 + hemSway, hip.y - 14, hip.x + hemW + hemSway, hemY);
    ctx.lineTo(hip.x - hemW + hemSway, hemY);
    ctx.quadraticCurveTo(hip.x - hemW * 0.95 + hemSway, hip.y - 14, shoulder.x - nx * shW * 0.92, shoulder.y + 2);
    ctx.closePath();
    ctx.fillStyle = rim3; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.4; ctx.stroke();

    // vạt trước sáng hơn
    ctx.beginPath();
    ctx.moveTo(shoulder.x + nx * shW * 0.24, shoulder.y + 4);
    ctx.lineTo(shoulder.x + nx * shW * 0.92, shoulder.y + 2);
    ctx.quadraticCurveTo(hip.x + hemW * 0.95 + hemSway, hip.y - 14, hip.x + hemW + hemSway, hemY);
    ctx.lineTo(hip.x + nx * hipW * 0.35, hip.y - 2);
    ctx.closePath();
    ctx.fillStyle = rim2; ctx.fill();

    // váy/vạt dưới đai cho hệ áo dài
    if (L.coat >= 0.9) {
      const skY = hip.y + 22 * build * L.coat;
      const skW = shW * 1.04 * L.coat;
      const skSway = sway * 0.8;
      ctx.beginPath();
      ctx.moveTo(hip.x - nx * hipW * 1.1, hip.y + 1);
      ctx.lineTo(hip.x + nx * hipW * 1.1, hip.y + 1);
      ctx.quadraticCurveTo(hip.x + skW * 0.9 + skSway, hip.y + 12, hip.x + skW + skSway, skY);
      ctx.lineTo(hip.x + skW * 0.3 + skSway * 0.7, skY - 7);
      ctx.lineTo(hip.x - skW * 0.25 + skSway * 0.5, skY + 1);
      ctx.lineTo(hip.x - skW * 0.68 + skSway * 0.3, skY - 6);
      ctx.lineTo(hip.x - skW + skSway, skY);
      ctx.quadraticCurveTo(hip.x - skW * 0.9 + skSway, hip.y + 12, hip.x - nx * hipW * 1.1, hip.y + 1);
      ctx.closePath();
      ctx.fillStyle = rim3; ctx.fill();
      ctx.strokeStyle = rim; ctx.lineWidth = 1.4; ctx.stroke();
    }

    // 7. giáp ngực chữ V
    ctx.beginPath();
    ctx.moveTo(shoulder.x - nx * shW * 0.9, shoulder.y - ny * shW * 0.9 + 2);
    ctx.lineTo(shoulder.x + nx * shW * 0.9, shoulder.y + ny * shW * 0.9 + 2);
    ctx.lineTo(hip.x + nx * hipW * 0.86, hip.y + ny * hipW * 0.86 - 8);
    ctx.lineTo(hip.x, hip.y - 11);
    ctx.lineTo(hip.x - nx * hipW * 0.86, hip.y - ny * hipW * 0.86 - 8);
    ctx.closePath();
    ctx.fillStyle = rim2; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.4; ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1.1;
    for (let i = 1; i <= 2; i++) {
      const k = i / 3;
      ctx.beginPath();
      ctx.moveTo(hip.x + dxT * k - nx * hipW * 0.72, hip.y + dyT * k - ny * hipW * 0.72);
      ctx.lineTo(hip.x + dxT * k + nx * hipW * 0.72, hip.y + dyT * k + ny * hipW * 0.72);
      ctx.stroke();
    }

    // lõi nguyên tố
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.85;
    const cx0 = hip.x + dxT * 0.68, cy0 = hip.y + dyT * 0.68;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(cx0, cy0 - 7); ctx.lineTo(cx0 + 4.2, cy0); ctx.lineTo(cx0, cy0 + 7); ctx.lineTo(cx0 - 4.2, cy0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = alpha;

    // 7b. giáp ngực nổi trên vạt áo
    ctx.beginPath();
    ctx.moveTo(shoulder.x - nx * shW * 0.86, shoulder.y - ny * shW * 0.86 + 3);
    ctx.lineTo(shoulder.x + nx * shW * 0.86, shoulder.y + ny * shW * 0.86 + 3);
    ctx.lineTo(hip.x + nx * hipW * 0.8, hip.y + ny * hipW * 0.8 - 9);
    ctx.lineTo(hip.x, hip.y - 13);
    ctx.lineTo(hip.x - nx * hipW * 0.8, hip.y - ny * hipW * 0.8 - 9);
    ctx.closePath();
    ctx.fillStyle = lighten(c.color2, 0.62); ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.30)'; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(shoulder.x - nx * shW * 0.5, shoulder.y + 4);
    ctx.lineTo(hip.x - nx * hipW * 0.3, hip.y - 10);
    ctx.stroke();

    // 8. đai lưng
    ctx.beginPath();
    ctx.moveTo(hip.x - nx * hipW * 1.08, hip.y - ny * hipW * 1.08 - 4);
    ctx.lineTo(hip.x + nx * hipW * 1.08, hip.y + ny * hipW * 1.08 - 4);
    ctx.lineTo(hip.x + nx * hipW * 1.08, hip.y + ny * hipW * 1.08 + 4);
    ctx.lineTo(hip.x - nx * hipW * 1.08, hip.y - ny * hipW * 1.08 + 4);
    ctx.closePath();
    ctx.fillStyle = rim2; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = rim;
    ctx.beginPath(); ctx.arc(hip.x + nx * hipW * 0.15, hip.y + ny * hipW * 0.15, 2.8, 0, 6.283); ctx.fill();

    // 9. cổ + đầu
    ctx.strokeStyle = skin; ctx.lineWidth = 5.6 * build;
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y + 2);
    ctx.lineTo(head.x, head.y + headR * 0.85);
    ctx.stroke();
    drawHead(ctx, c, head, headR, alpha, o, cols);

    // 10. giáp vai + tay trước
    ctx.save();
    ctx.translate(shoulder.x, shoulder.y);
    ctx.rotate(p.lean * 0.35);
    ctx.beginPath();
    ctx.moveTo(-10.5 * L.pad, 4.5 * L.pad);
    ctx.quadraticCurveTo(-13 * L.pad, -11 * L.pad, 0.5, -10.5 * L.pad);
    ctx.quadraticCurveTo(14.5 * L.pad, -9 * L.pad, 11.5 * L.pad, 4.5 * L.pad);
    ctx.quadraticCurveTo(0.5, 10.5 * L.pad, -10.5 * L.pad, 4.5 * L.pad);
    ctx.closePath();
    ctx.fillStyle = rim2; ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();

    seg(ctx, shoulder, elbowF, armW * 1.04, armW * 0.82, rim3, rim, 1.25, true);
    seg(ctx, elbowF, handF, armW * 0.86, armW * 0.64, skin, rim, 1.25, true);
    ctx.fillStyle = rim3;
    ctx.beginPath(); ctx.arc(elbowF.x, elbowF.y, armW * 0.62, 0, 6.283); ctx.fill();
    ctx.fillStyle = rim2;
    ctx.beginPath(); ctx.arc(handF.x, handF.y, armW * 0.86, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rim; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = rim;
    ctx.beginPath(); ctx.arc(handF.x + 2, handF.y - 2.5, armW * 0.24, 0, 6.283); ctx.fill();

    // 11. vũ khí
    drawWeapon(ctx, c, handF, p, o, alpha);

    if (o.shield) {
      ctx.globalAlpha = alpha * 0.5;
      ctx.strokeStyle = c.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -62, 40, 66, 0, 0, 6.283); ctx.stroke();
    }
    if (o.counter) {
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = '#ffd9a8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -62, 44 + Math.sin(o.t * 20) * 3, 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawCloth(ctx, c, p, o, shoulder, hip) {
    const t = o.t || 0;
    const vx = o.vx || 0;
    const flow = Math.max(-1, Math.min(1, vx / 700));
    const flutter = Math.sin(t * 6) * (0.12 + Math.abs(flow) * 0.45);
    const alpha = o.alpha === undefined ? 1 : o.alpha;
    const L = (c.cloth === 'cloak') ? 58 : (c.cloth === 'cape' ? 42 : 30);
    const W = (c.cloth === 'cloak') ? 32 : (c.cloth === 'cape' ? 24 : 8);
    const lift = o.onGround ? 0 : -10;

    if (c.cloth === 'scarf') {
      const len = L + Math.abs(flow) * 26;
      const fy = shoulder.y + 2 + lift;
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineCap = 'round';
      ctx.strokeStyle = c.color2; ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(shoulder.x - 2, fy);
      ctx.quadraticCurveTo(shoulder.x - len * 0.6, fy + 4 + flutter * 8, shoulder.x - len, fy + 8 + flutter * 16);
      ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();
    } else if (c.cloth === 'cape' || c.cloth === 'cloak') {
      const sway = flutter * 10;
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = c.color2;
      ctx.beginPath();
      ctx.moveTo(shoulder.x - 4, shoulder.y + 2);
      ctx.quadraticCurveTo(shoulder.x - W + sway, shoulder.y + L * 0.55 + lift, hip.x - W * 0.5 + sway * 1.5, hip.y + L + lift);
      ctx.quadraticCurveTo(hip.x - 2, hip.y + L * 0.5 + lift, hip.x + 2, hip.y + L * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    } else if (c.cloth === 'pad') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = c.color2;
      ctx.beginPath(); ctx.arc(shoulder.x - 8, shoulder.y + 2, 9.5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(shoulder.x - 8, shoulder.y + 2, 9.5, 0, 6.283); ctx.stroke();
      ctx.restore();
    }
  }

  function drawWeapon(ctx, c, hand, p, o, alpha) {
    const ang = p.aF[0] + p.aF[1];
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(ang * 0.85 + 0.16);
    ctx.globalAlpha = alpha;
    const w = (o && o.weaponId && o.weaponId !== 'none') ? o.weaponId : c.weapon;
    if (w === 'hammer' || w === 'war_hammer') {
      ctx.strokeStyle = '#4a3320'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -54); ctx.stroke();
      ctx.fillStyle = '#9aa6b8';
      ctx.beginPath();
      ctx.moveTo(-16, -54); ctx.lineTo(16, -54); ctx.lineTo(20, -78); ctx.lineTo(-20, -78);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(0, -66, 4, 0, 6.283); ctx.fill();
    } else if (w === 'chakram') {
      ctx.strokeStyle = '#cfd8e6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -16, 15, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -16, 19, 0, 6.283); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.4;
        ctx.fillStyle = '#eef4ff';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 19, -16 + Math.sin(a) * 19);
        ctx.lineTo(Math.cos(a + 0.22) * 27, -16 + Math.sin(a + 0.22) * 27);
        ctx.lineTo(Math.cos(a + 0.1) * 19, -16 + Math.sin(a + 0.1) * 19);
        ctx.closePath(); ctx.fill();
      }
    } else if (w === 'chain_blade') {
      ctx.strokeStyle = '#9aa6b8'; ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.arc(0, -8 - i * 12, 4.5, 0, 6.283); ctx.stroke();
      }
      ctx.strokeStyle = '#e6eefc'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -68); ctx.lineTo(0, -104); ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -68); ctx.lineTo(0, -104); ctx.stroke();
    } else if (w === 'claw') {
      ctx.strokeStyle = '#e8eef7'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 5, 2);
        ctx.quadraticCurveTo(i * 8, -22, i * 12, -38);
        ctx.stroke();
      }
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 5, 2); ctx.quadraticCurveTo(i * 8, -22, i * 12, -38); ctx.stroke();
      }
    } else if (w === 'katana') {
      ctx.strokeStyle = '#eef6ff'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(-3, -72); ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-3, -72); ctx.stroke();
      ctx.strokeStyle = '#9fb3c8'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-9, 4); ctx.lineTo(9, 4); ctx.stroke();
      ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 18); ctx.stroke();
    } else if (w === 'greatsword') {
      ctx.fillStyle = '#dfeaf5';
      ctx.beginPath();
      ctx.moveTo(-7, 4); ctx.lineTo(-9, -62); ctx.lineTo(0, -78); ctx.lineTo(9, -62); ctx.lineTo(7, 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = '#8b9bb0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(13, 2); ctx.stroke();
      ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 20); ctx.stroke();
    } else if (w === 'spear') {
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -82); ctx.stroke();
      ctx.fillStyle = '#dfeaf5';
      ctx.beginPath(); ctx.moveTo(0, -102); ctx.lineTo(5, -84); ctx.lineTo(-5, -84); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-5, -80); ctx.lineTo(5, -80); ctx.stroke();
    } else if (w === 'twin_blades') {
      for (const off of [-5, 5]) {
        ctx.save(); ctx.translate(off, 0); ctx.rotate(off > 0 ? 0.16 : -0.16);
        ctx.strokeStyle = '#e6dcf5'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -38); ctx.stroke();
        ctx.strokeStyle = c.color; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -38); ctx.stroke();
        ctx.restore();
      }
    } else if (w === 'gauntlets') {
      ctx.fillStyle = '#2a1a12';
      ctx.beginPath();
      ctx.moveTo(-11, -8); ctx.lineTo(6, -12); ctx.lineTo(13, 2); ctx.lineTo(-5, 10); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = c.color; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = c.color;
      for (let i = 0; i < 3; i++) ctx.fillRect(-7 + i * 6, -14, 4, 4);
    } else if (w === 'sword') {
      ctx.strokeStyle = '#dfeaf5'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -64); ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -64); ctx.stroke();
      ctx.strokeStyle = '#8b9bb0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
    } else if (w === 'dagger') {
      for (const off of [-5, 5]) {
        ctx.save(); ctx.translate(off, 0); ctx.rotate(off > 0 ? 0.12 : -0.12);
        ctx.strokeStyle = '#e6dcf5'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -34); ctx.stroke();
        ctx.strokeStyle = c.color; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
        ctx.restore();
      }
    } else if (w === 'fist') {
      ctx.save();
      ctx.translate(2, 2);
      ctx.fillStyle = '#2a1a12';
      ctx.beginPath();
      ctx.moveTo(-9, -6); ctx.lineTo(4, -9); ctx.lineTo(10, 1); ctx.lineTo(-4, 8); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = c.color; ctx.lineWidth = 2.2; ctx.stroke();
      // đốt ngón tay phát sáng
      ctx.fillStyle = c.color;
      for (let i = 0; i < 3; i++) ctx.fillRect(-6 + i * 5, -10, 3.2, 3);
      ctx.restore();
    } else if (w === 'bow') {
      ctx.strokeStyle = c.color; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -14, 24, -1.9, 1.9); ctx.stroke();
      ctx.strokeStyle = 'rgba(230,255,245,.65)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-22, -8); ctx.lineTo(-22, -20); ctx.stroke();
      ctx.strokeStyle = '#dfffe9'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(4, -10); ctx.lineTo(40, -10); ctx.stroke();
    } else if (w === 'staff') {
      ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -70); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -76, 8, 0, 6.283);
      ctx.fillStyle = c.color; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createRadialGradient(0, -76, 1, 0, -76, 17);
      sg.addColorStop(0, c.color); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, -76, 17, 0, 6.283); ctx.fill();
      ctx.restore();
    } else if (w === 'scythe') {
      ctx.strokeStyle = '#5a2233'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -72); ctx.stroke();
      ctx.strokeStyle = '#ffd0da'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(-2, -72, 26, -0.35, 1.9); ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(-2, -72, 26, -0.35, 1.9); ctx.stroke();
    }
    ctx.restore();
  }

  function drawGhost(ctx, g) {
    const c = window.HA.CHARS[g.charId];
    const k = g.life / g.max;
    ctx.save();
    ctx.globalAlpha = k * 0.45;
    ctx.translate(g.x, g.y); ctx.scale(g.facing, 1);
    ctx.globalCompositeOperation = 'lighter';
    drawSkeleton(ctx, g.pose, c, { alpha: k * 0.5 });
    ctx.restore();
  }

  window.HA = window.HA || {};
  window.HA.Fighter = Fighter;
  window.HA.drawGhost = drawGhost;
  window.HA.POSES = POSES;
})();
