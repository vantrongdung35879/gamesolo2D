/* Hustle Arena — data.js
 * Toàn bộ số liệu chiến đấu ở đây, data-driven.
 * 6 archetype (kiếm/quyền/song đao/cung/pháp trượng/lưỡi hái) × 6 nguyên tố
 * (lôi/hỏa/băng/phong/huyết/quang) = 36 nhân vật có cơ chế khác nhau thật.
 */
(function () {
  'use strict';

  const M = (name, o) => Object.assign({
    name, dir: 'n', type: 'slash', pose: 'slashH',
    startup: 8, active: 6, recovery: 14,
    dmg: 40, hitstun: 16, kbx: 170, kby: -40,
    reach: 78, hitH: 74, yOff: -72,
    cost: 0, cd: 0, moveX: 0, moveY: 0,
    hits: 1, interval: 9,
    armor: false, invuln: false, launcher: false, knockdown: false,
    proj: null, aoe: null, buff: null, heal: 0, lifesteal: 0,
    burn: 0, slow: 0, slowTime: 0,
    color: null, sfx: 'slash', shake: 6, hitstop: 0
  }, o);

  // ---------- NGUYÊN TỐ ----------
  const ELEMENTS = {
    loi: { id: 'loi', name: 'Lôi', title: 'sấm sét', color: '#35d6ff', color2: '#0b5f86', eye: '#eafcff', dmgMul: 1.0, cdMul: 0.88, speed: 8, amb: 'spark', desc: 'Hồi chiêu nhanh, đòn nối tiếp liên tục.' },
    hoa: { id: 'hoa', name: 'Hỏa', title: 'lửa', color: '#ff7a2f', color2: '#7a2b06', eye: '#ffe6c9', dmgMul: 1.15, burn: 0.4, hpMul: 0.97, amb: 'ember', desc: 'Sát thương cao, đòn trúng gây thiêu đốt.' },
    bang: { id: 'bang', name: 'Băng', title: 'băng', color: '#a8e2ff', color2: '#2a5a80', eye: '#ffffff', dmgMul: 0.95, slow: 0.34, slowTime: 1.3, hpMul: 1.06, amb: 'snow', desc: 'Đòn trúng làm chậm, máu cao hơn.' },
    phong: { id: 'phong', name: 'Phong', title: 'gió', color: '#46e39b', color2: '#0b5c3c', eye: '#e7fff4', dmgMul: 0.92, pushMul: 1.32, speed: 18, airDashes: 1, amb: 'wind', desc: 'Đẩy xa, di chuyển nhanh, lướt trên không thêm 1 lần.' },
    huyet: { id: 'huyet', name: 'Huyết', title: 'máu', color: '#ff3b6b', color2: '#6b0a20', eye: '#ffe0e8', dmgMul: 1.08, lifesteal: 0.15, hpMul: 0.92, amb: 'blood', desc: 'Hút máu khi đánh trúng, đổi lấy máu thấp hơn.' },
    quang: { id: 'quang', name: 'Quang', title: 'ánh sáng', color: '#ffd75e', color2: '#8a6a10', eye: '#fff6d8', dmgMul: 1.0, lifesteal: 0.06, hpMul: 1.04, amb: 'light', desc: 'Đánh trúng hồi một ít máu, trụ trận tốt.' }
  };

  function AE(m, el) {
    if (!m) return m;
    const out = Object.assign({}, m);
    out.color = el.color;
    if (el.dmgMul && out.dmg) out.dmg = Math.round(out.dmg * el.dmgMul);
    if (el.burn) out.burn = el.burn;
    if (el.slow) { out.slow = el.slow; out.slowTime = el.slowTime || 1.2; }
    if (el.lifesteal) out.lifesteal = Math.max(out.lifesteal || 0, el.lifesteal);
    if (el.pushMul && out.kbx) out.kbx = Math.round(out.kbx * el.pushMul);
    if (out.proj) {
      const p = Object.assign({}, out.proj, { color: el.color });
      if (el.dmgMul && p.dmg) p.dmg = Math.round(p.dmg * el.dmgMul);
      out.proj = p;
    }
    if (out.aoe) out.aoe = Object.assign({}, out.aoe, { color: el.color });
    return out;
  }

  // ---------- ARCHETYPE ----------
  const ARCH = {
    kiem: {
      name: 'Kiếm', title: 'kiếm sĩ', weapon: 'sword', cloth: 'none', build: 1.0,
      hp: 1000, speed: 275, jump: 812, weight: 1.0, airJumps: 1, airDashes: 1,
      stats: { atk: 3, spd: 4, def: 3, rng: 3, air: 3 },
      kit(el) {
        const A = m => AE(m, el);
        return {
          skills: [
            { id: 'S1', name: 'Liên Trảm', cd: 0, cost: 0, variants: {
              n: A(M('Tam Liên Trảm', { dmg: 26, hits: 3, interval: 9, startup: 7, active: 24, recovery: 15, reach: 92, kbx: 120 })),
              up: A(M('Thăng Trảm', { dir: 'up', pose: 'uppercut', dmg: 62, startup: 9, active: 8, recovery: 20, reach: 84, hitH: 120, yOff: -96, kbx: 90, kby: -560, launcher: true, moveY: -120, shake: 9 })),
              down: A(M('Địa Trảm', { dir: 'down', pose: 'slashV', dmg: 52, startup: 11, active: 7, recovery: 22, reach: 96, hitH: 48, yOff: -30, kbx: 210, kby: -80, knockdown: true })),
              fwd: A(M('Xuyên Trảm', { dir: 'fwd', type: 'dash', pose: 'dash', dmg: 70, startup: 8, active: 10, recovery: 19, reach: 110, moveX: 620, kbx: 320, kby: -120, shake: 9 }))
            } },
            { id: 'S2', name: 'Kiếm Khí', cd: 3, cost: 12, variants: {
              n: A(M('Chân Khí Trảm', { type: 'shot', pose: 'thrust', dmg: 0, startup: 12, active: 4, recovery: 20, proj: { speed: 780, r: 16, life: 1.1, dmg: 58, kind: 'bolt', kbx: 220, kby: -60 } })),
              up: A(M('Thiên Trảm', { type: 'aoe', pose: 'cast', dmg: 78, startup: 22, active: 8, recovery: 24, aoe: { r: 92, atX: 210, atY: 0, life: 0.42, kind: 'boltdown', delay: 0.28 }, shake: 11 })),
              down: A(M('Trảm Khí Địa', { type: 'aoe', pose: 'slam', dmg: 66, startup: 16, active: 8, recovery: 24, aoe: { r: 132, atX: 130, atY: 0, life: 0.5, kind: 'chain' }, shake: 10 })),
              fwd: A(M('Ảnh Bộ Trảm', { type: 'dash', pose: 'dash', dmg: 64, startup: 6, active: 10, recovery: 18, reach: 100, teleport: 250, invuln: true, kbx: 280, shake: 8 }))
            } },
            { id: 'S3', name: 'Kiếm Ý', cd: 7, cost: 20, variants: {
              n: A(M('Tụ Kiếm', { type: 'buff', pose: 'cast', dmg: 0, startup: 14, active: 6, recovery: 22, buff: { atk: 0.25, shield: 45, speed: 0.1, time: 7 } })),
              up: A(M('Phóng Trảm', { type: 'aoe', pose: 'cast', dmg: 70, startup: 12, active: 10, recovery: 22, aoe: { r: 110, atX: 20, atY: -120, life: 0.36, kind: 'nova' }, kbx: 120, kby: -420, launcher: true, shake: 10 })),
              down: A(M('Kiếm Trận', { type: 'field', pose: 'slam', dmg: 0, startup: 16, active: 8, recovery: 24, aoe: { r: 150, atX: 0, atY: 0, life: 2.2, kind: 'static', tick: 0.42, dmg: 18 } }))
            } }
          ],
          ult: { id: 'ULT', name: 'Kiếm Vực Tuyệt Thế', cost: 100, cd: 1, variants: {
            n: A(M('Thiên Trụ Trảm', { type: 'aoe', pose: 'cast', dmg: 240, startup: 34, active: 16, recovery: 34, aoe: { r: 150, atX: 200, atY: 0, life: 0.9, kind: 'pillar', delay: 0.5 }, kbx: 380, kby: -380, shake: 22, hitstop: 16, invuln: true })),
            up: A(M('Vạn Kiếm Trảm', { type: 'field', pose: 'cast', dmg: 0, startup: 30, active: 20, recovery: 30, aoe: { r: 420, atX: 120, atY: -60, life: 1.6, kind: 'storm', tick: 0.16, dmg: 26 }, shake: 18, invuln: true })),
            down: A(M('Kiếm Vực', { type: 'aoe', pose: 'slam', dmg: 210, startup: 28, active: 18, recovery: 32, aoe: { r: 260, atX: 0, atY: 0, life: 0.8, kind: 'nova' }, kbx: 520, kby: -300, shake: 20, hitstop: 14, invuln: true }))
          } }
        };
      }
    },

    quyen: {
      name: 'Quyền', title: 'cự thạch', weapon: 'fist', cloth: 'pad', build: 1.28,
      hp: 1250, speed: 214, jump: 700, weight: 1.45, airJumps: 0, airDashes: 0,
      stats: { atk: 5, spd: 2, def: 5, rng: 2, air: 1 },
      kit(el) {
        const A = m => AE(m, el);
        return {
          skills: [
            { id: 'S1', name: 'Quyền Búa', cd: 0, cost: 0, variants: {
              n: A(M('Trọng Quyền', { type: 'punch', pose: 'punch', dmg: 36, hits: 3, interval: 12, startup: 11, active: 26, recovery: 20, reach: 86, kbx: 150, shake: 8 })),
              up: A(M('Thiên Quyền', { dir: 'up', pose: 'uppercut', dmg: 85, startup: 13, active: 9, recovery: 26, reach: 88, hitH: 130, yOff: -100, kbx: 100, kby: -620, launcher: true, moveY: -140, armor: true, shake: 12 })),
              down: A(M('Địa Quyền', { dir: 'down', pose: 'slam', dmg: 74, startup: 16, active: 8, recovery: 26, reach: 110, hitH: 54, yOff: -26, kbx: 240, kby: -60, knockdown: true, aoe: { r: 110, atX: 70, atY: 0, life: 0.4, kind: 'shock' }, shake: 14 })),
              fwd: A(M('Thiết Xa', { dir: 'fwd', type: 'dash', pose: 'dash', dmg: 92, startup: 14, active: 12, recovery: 24, reach: 96, moveX: 520, kbx: 420, kby: -160, armor: true, shake: 13 }))
            } },
            { id: 'S2', name: 'Địa Chấn', cd: 4, cost: 15, variants: {
              n: A(M('Chấn Ba', { type: 'shot', pose: 'punch', dmg: 0, startup: 16, active: 5, recovery: 24, proj: { speed: 460, r: 26, life: 1.4, dmg: 64, kind: 'wave', kbx: 260, kby: -120, ground: true }, shake: 10 })),
              up: A(M('Thạch Đột', { type: 'aoe', pose: 'slam', dmg: 80, startup: 18, active: 10, recovery: 26, aoe: { r: 96, atX: 170, atY: 0, life: 0.5, kind: 'spikes' }, kbx: 160, kby: -520, launcher: true, shake: 12 })),
              down: A(M('Đại Địa Chấn', { type: 'aoe', pose: 'slam', dmg: 88, startup: 20, active: 10, recovery: 28, aoe: { r: 190, atX: 0, atY: 0, life: 0.55, kind: 'shock' }, kbx: 300, kby: -180, shake: 16 })),
              fwd: A(M('Cầm Kích', { type: 'grab', pose: 'punch', dmg: 110, startup: 12, active: 6, recovery: 30, reach: 84, kbx: 460, kby: -260, shake: 12 }))
            } },
            { id: 'S3', name: 'Thiết Giáp', cd: 8, cost: 22, variants: {
              n: A(M('Thiết Bì', { type: 'buff', pose: 'cast', dmg: 0, startup: 14, active: 6, recovery: 20, buff: { atk: 0.2, shield: 90, speed: -0.05, time: 6 } })),
              up: A(M('Thiên Thạch Áp', { type: 'dive', pose: 'slam', dmg: 96, startup: 14, active: 16, recovery: 24, reach: 90, hitH: 90, yOff: -50, moveY: 900, kbx: 220, kby: -240, armor: true, shake: 15 })),
              down: A(M('Phản Kích', { type: 'buff', pose: 'guard', dmg: 0, startup: 6, active: 18, recovery: 18, buff: { counter: 90, time: 0.6 } }))
            } }
          ],
          ult: { id: 'ULT', name: 'Thiên Thạch Trấn', cost: 100, cd: 1, variants: {
            n: A(M('Thiên Thạch', { type: 'aoe', pose: 'cast', dmg: 265, startup: 36, active: 18, recovery: 34, aoe: { r: 170, atX: 200, atY: 0, life: 0.9, kind: 'meteor', delay: 0.55 }, kbx: 420, kby: -320, shake: 24, hitstop: 16, invuln: true })),
            up: A(M('Mưa Thiên Thạch', { type: 'field', pose: 'cast', dmg: 0, startup: 32, active: 22, recovery: 30, aoe: { r: 380, atX: 80, atY: -40, life: 1.7, kind: 'meteors', tick: 0.2, dmg: 32 }, shake: 18, invuln: true })),
            down: A(M('Địa Liệt', { type: 'aoe', pose: 'slam', dmg: 230, startup: 30, active: 20, recovery: 34, aoe: { r: 300, atX: 0, atY: 0, life: 0.9, kind: 'rift' }, kbx: 520, kby: -420, shake: 22, hitstop: 14, invuln: true }))
          } }
        };
      }
    },

    dao: {
      name: 'Song Đao', title: 'sát thủ', weapon: 'dagger', cloth: 'scarf', build: 0.9,
      hp: 880, speed: 332, jump: 862, weight: 0.82, airJumps: 2, airDashes: 2,
      stats: { atk: 2, spd: 5, def: 2, rng: 2, air: 5 },
      kit(el) {
        const A = m => AE(m, el);
        return {
          skills: [
            { id: 'S1', name: 'Song Ảnh', cd: 0, cost: 0, variants: {
              n: A(M('Tứ Liên Đao', { dmg: 17, hits: 4, interval: 6, startup: 5, active: 22, recovery: 12, reach: 76, kbx: 90, shake: 4 })),
              up: A(M('Phi Cước', { dir: 'up', type: 'kick', pose: 'kick', dmg: 48, startup: 7, active: 8, recovery: 16, reach: 80, hitH: 110, yOff: -92, kbx: 80, kby: -520, launcher: true, moveY: -160, shake: 7 })),
              down: A(M('Hạ Đao', { dir: 'down', pose: 'slashV', dmg: 42, startup: 8, active: 7, recovery: 16, reach: 84, hitH: 50, yOff: -28, kbx: 180, kby: -60, knockdown: true, shake: 6 })),
              fwd: A(M('Ảnh Xuyên', { dir: 'fwd', type: 'dash', pose: 'dash', dmg: 58, startup: 6, active: 9, recovery: 15, reach: 86, moveX: 700, invuln: true, kbx: 220, shake: 6 }))
            } },
            { id: 'S2', name: 'Phân Thân', cd: 4, cost: 14, variants: {
              n: A(M('Phân Thân Trảm', { type: 'shot', pose: 'thrust', dmg: 0, startup: 10, active: 4, recovery: 18, proj: { speed: 900, r: 18, life: 0.9, dmg: 52, kind: 'ghost', kbx: 180, kby: -80 } })),
              up: A(M('Không Kích', { type: 'dive', pose: 'kick', dmg: 66, startup: 10, active: 18, recovery: 18, reach: 78, hitH: 84, yOff: -60, moveY: 760, invuln: true, kbx: 160, kby: -300, shake: 8 })),
              down: A(M('Ảnh Bẫy', { type: 'aoe', pose: 'slam', dmg: 70, startup: 20, active: 8, recovery: 20, aoe: { r: 100, atX: 130, atY: 0, life: 0.4, kind: 'shadow', delay: 0.34 }, kbx: 120, kby: -480, launcher: true, shake: 8 })),
              fwd: A(M('Đổi Bóng', { type: 'dash', pose: 'dash', dmg: 62, startup: 5, active: 10, recovery: 14, reach: 84, teleport: 280, behind: true, invuln: true, kbx: 240, shake: 7 }))
            } },
            { id: 'S3', name: 'Hư Không', cd: 6, cost: 18, variants: {
              n: A(M('Ẩn Thân', { type: 'buff', pose: 'cast', dmg: 0, startup: 6, active: 4, recovery: 14, buff: { dodge: 0.5, speed: 0.2, time: 0.9 }, invuln: true })),
              up: A(M('Phi Tiêu', { type: 'shot', pose: 'thrust', dmg: 0, startup: 8, active: 4, recovery: 14, moveY: -220, proj: { speed: 820, r: 12, life: 0.9, dmg: 44, kind: 'shard', count: 3, spread: 0.16, kbx: 120, kby: -60 } })),
              down: A(M('Khói Độc', { type: 'field', pose: 'slam', dmg: 0, startup: 12, active: 6, recovery: 16, aoe: { r: 130, atX: 40, atY: 0, life: 1.4, kind: 'smoke', tick: 0.35, dmg: 12 } }))
            } }
          ],
          ult: { id: 'ULT', name: 'Vạn Ảnh Trảm', cost: 100, cd: 1, variants: {
            n: A(M('Vạn Ảnh', { type: 'dash', pose: 'dash', dmg: 26, hits: 9, interval: 4, startup: 18, active: 40, recovery: 26, reach: 120, moveX: 120, kbx: 60, kby: -40, invuln: true, shake: 9, hitstop: 4 })),
            up: A(M('Không Trảm', { type: 'dash', pose: 'kick', dmg: 30, hits: 7, interval: 5, startup: 16, active: 34, recovery: 24, reach: 110, moveY: -260, moveX: 60, kbx: 70, kby: -80, invuln: true, shake: 9 })),
            down: A(M('Ảnh Vực', { type: 'aoe', pose: 'slam', dmg: 205, startup: 26, active: 18, recovery: 30, aoe: { r: 240, atX: 0, atY: 0, life: 0.9, kind: 'shadownova' }, kbx: 460, kby: -380, shake: 20, hitstop: 12, invuln: true }))
          } }
        };
      }
    },

    cung: {
      name: 'Cung', title: 'lãng khách', weapon: 'bow', cloth: 'cape', build: 0.96,
      hp: 950, speed: 288, jump: 820, weight: 0.95, airJumps: 1, airDashes: 1,
      stats: { atk: 3, spd: 4, def: 2, rng: 5, air: 4 },
      kit(el) {
        const A = m => AE(m, el);
        return {
          skills: [
            { id: 'S1', name: 'Xuyên Phong', cd: 0, cost: 0, variants: {
              n: A(M('Phong Tiễn', { type: 'shot', pose: 'shoot', dmg: 0, startup: 9, active: 4, recovery: 15, proj: { speed: 900, r: 12, life: 1.3, dmg: 46, kind: 'arrow', kbx: 160, kby: -40 } })),
              up: A(M('Mưa Tiễn', { type: 'shot', pose: 'shoot', dmg: 0, startup: 14, active: 6, recovery: 20, proj: { speed: 520, r: 12, life: 1.4, dmg: 34, kind: 'arrowrain', count: 4, spread: 0.5, kbx: 100, kby: -120 } })),
              down: A(M('Hạ Tiễn', { dir: 'down', type: 'shot', pose: 'shoot', dmg: 0, startup: 12, active: 5, recovery: 18, proj: { speed: 760, r: 12, life: 1.1, dmg: 52, kind: 'arrow', kbx: 220, kby: -30, ground: true } })),
              fwd: A(M('Xuyên Giáp Tiễn', { dir: 'fwd', type: 'shot', pose: 'shoot', dmg: 0, startup: 16, active: 5, recovery: 22, proj: { speed: 1100, r: 14, life: 1.2, dmg: 74, kind: 'pierce', kbx: 260, kby: -80, pierce: true } }))
            } },
            { id: 'S2', name: 'Phong Bộ', cd: 3, cost: 12, variants: {
              n: A(M('Lùi Bắn', { type: 'shot', pose: 'shoot', dmg: 0, startup: 8, active: 4, recovery: 14, moveX: -320, proj: { speed: 860, r: 12, life: 1.1, dmg: 40, kind: 'arrow', kbx: 140, kby: -40 } })),
              up: A(M('Không Tiễn', { type: 'shot', pose: 'shoot', dmg: 0, startup: 8, active: 4, recovery: 14, moveY: -420, proj: { speed: 780, r: 12, life: 1.2, dmg: 42, kind: 'arrow', kbx: 120, kby: -160 } })),
              down: A(M('Bẫy Gió', { type: 'aoe', pose: 'cast', dmg: 34, startup: 16, active: 8, recovery: 18, aoe: { r: 92, atX: 120, atY: 0, life: 3.0, kind: 'trap', tick: 0.6, dmg: 22 } })),
              fwd: A(M('Cước Phong', { dir: 'fwd', type: 'kick', pose: 'kick', dmg: 58, startup: 9, active: 9, recovery: 18, reach: 92, moveX: 380, kbx: 300, kby: -180, shake: 7 }))
            } },
            { id: 'S3', name: 'Bão Tố', cd: 7, cost: 20, variants: {
              n: A(M('Cuồng Phong', { type: 'aoe', pose: 'cast', dmg: 30, startup: 14, active: 10, recovery: 24, aoe: { r: 150, atX: 90, atY: -40, life: 0.5, kind: 'gust' }, kbx: 520, kby: -120, shake: 10 })),
              up: A(M('Lốc Xoáy', { type: 'field', pose: 'cast', dmg: 0, startup: 16, active: 10, recovery: 24, aoe: { r: 110, atX: 160, atY: -60, life: 1.6, kind: 'tornado', tick: 0.18, dmg: 16 }, shake: 8 })),
              down: A(M('Vành Gió', { type: 'aoe', pose: 'slam', dmg: 60, startup: 16, active: 10, recovery: 22, aoe: { r: 190, atX: 0, atY: 0, life: 0.5, kind: 'ring' }, kbx: 380, kby: -240, shake: 10 }))
            } }
          ],
          ult: { id: 'ULT', name: 'Vạn Tiễn Xuyên Mây', cost: 100, cd: 1, variants: {
            n: A(M('Vạn Tiễn', { type: 'shot', pose: 'shoot', dmg: 0, startup: 24, active: 30, recovery: 28, proj: { speed: 760, r: 12, life: 2.2, dmg: 22, kind: 'arrowrain', count: 14, spread: 0.9, interval: 3 }, shake: 14, invuln: true })),
            up: A(M('Thiên Vũ', { type: 'field', pose: 'cast', dmg: 0, startup: 26, active: 20, recovery: 26, aoe: { r: 420, atX: 100, atY: -80, life: 1.8, kind: 'arrowstorm', tick: 0.14, dmg: 24 }, shake: 16, invuln: true })),
            down: A(M('Bão Tiễn', { type: 'aoe', pose: 'slam', dmg: 200, startup: 26, active: 18, recovery: 30, aoe: { r: 210, atX: 60, atY: 0, life: 0.8, kind: 'explosion' }, kbx: 420, kby: -300, shake: 20, hitstop: 12, invuln: true }))
          } }
        };
      }
    },

    phap: {
      name: 'Pháp', title: 'pháp sư', weapon: 'staff', cloth: 'cloak', build: 1.0,
      hp: 920, speed: 265, jump: 790, weight: 0.92, airJumps: 1, airDashes: 1,
      stats: { atk: 3, spd: 3, def: 3, rng: 5, air: 3 },
      kit(el) {
        const A = m => AE(m, el);
        return {
          skills: [
            { id: 'S1', name: 'Pháp Châm', cd: 0, cost: 0, variants: {
              n: A(M('Pháp Đạn', { type: 'shot', pose: 'cast', dmg: 0, startup: 9, active: 4, recovery: 14, proj: { speed: 680, r: 16, life: 1.3, dmg: 50, kind: 'orb', kbx: 180, kby: -60 } })),
              up: A(M('Thăng Nộ', { dir: 'up', pose: 'cast', dmg: 58, startup: 10, active: 8, recovery: 18, reach: 86, hitH: 116, yOff: -96, kbx: 100, kby: -540, launcher: true, shake: 8 })),
              down: A(M('Trầm Nộ', { dir: 'down', pose: 'slam', dmg: 52, startup: 12, active: 8, recovery: 20, reach: 94, hitH: 52, yOff: -30, kbx: 200, kby: -70, knockdown: true, shake: 8 })),
              fwd: A(M('Xuyên Phá', { dir: 'fwd', type: 'dash', pose: 'dash', dmg: 62, startup: 9, active: 10, recovery: 19, reach: 98, moveX: 560, kbx: 280, kby: -110, shake: 8 }))
            } },
            { id: 'S2', name: 'Nguyên Tố', cd: 3.5, cost: 14, variants: {
              n: A(M('Pháp Thuật Xạ', { type: 'shot', pose: 'cast', dmg: 0, startup: 12, active: 4, recovery: 20, proj: { speed: 640, r: 18, life: 1.2, dmg: 60, kind: 'orb', kbx: 220, kby: -80 } })),
              up: A(M('Thiên Giáng', { type: 'aoe', pose: 'cast', dmg: 80, startup: 22, active: 8, recovery: 24, aoe: { r: 100, atX: 210, atY: 0, life: 0.5, kind: 'boltdown', delay: 0.3 }, shake: 11 })),
              down: A(M('Nguyên Tố Trận', { type: 'field', pose: 'slam', dmg: 0, startup: 16, active: 8, recovery: 24, aoe: { r: 150, atX: 60, atY: 0, life: 2.2, kind: 'static', tick: 0.4, dmg: 20 } })),
              fwd: A(M('Nguyên Tố Xung', { type: 'shot', pose: 'thrust', dmg: 0, startup: 14, active: 5, recovery: 22, proj: { speed: 980, r: 16, life: 1.1, dmg: 70, kind: 'pierce', kbx: 300, kby: -90, pierce: true } }))
            } },
            { id: 'S3', name: 'Hộ Thuẫn', cd: 7, cost: 20, variants: {
              n: A(M('Hộ Thuẫn', { type: 'buff', pose: 'cast', dmg: 0, startup: 12, active: 6, recovery: 20, buff: { shield: 110, speed: 0.05, time: 5 } })),
              up: A(M('Hút Nộ', { type: 'grab', pose: 'cast', dmg: 50, startup: 14, active: 8, recovery: 24, reach: 100, heal: 70, shake: 8 })),
              down: A(M('Từ Trường', { type: 'aoe', pose: 'slam', dmg: 44, startup: 16, active: 8, recovery: 22, aoe: { r: 170, atX: 0, atY: 0, life: 0.5, kind: 'ring' }, kbx: 380, kby: -220, shake: 9 }))
            } }
          ],
          ult: { id: 'ULT', name: 'Nguyên Tố Tuyệt Diệu', cost: 100, cd: 1, variants: {
            n: A(M('Nguyên Tố Trụ', { type: 'aoe', pose: 'cast', dmg: 250, startup: 32, active: 16, recovery: 34, aoe: { r: 160, atX: 200, atY: 0, life: 0.9, kind: 'pillar', delay: 0.5 }, kbx: 400, kby: -380, shake: 22, hitstop: 16, invuln: true })),
            up: A(M('Thiên Phạt', { type: 'field', pose: 'cast', dmg: 0, startup: 30, active: 20, recovery: 30, aoe: { r: 400, atX: 100, atY: -60, life: 1.7, kind: 'storm', tick: 0.16, dmg: 28 }, shake: 18, invuln: true })),
            down: A(M('Nguyên Tố Nộ', { type: 'aoe', pose: 'slam', dmg: 215, startup: 28, active: 18, recovery: 32, aoe: { r: 250, atX: 0, atY: 0, life: 0.9, kind: 'nova' }, kbx: 500, kby: -320, shake: 20, hitstop: 14, invuln: true }))
          } }
        };
      }
    },

    liem: {
      name: 'Liêm', title: 'tử thần', weapon: 'scythe', cloth: 'cloak', build: 1.1,
      hp: 1080, speed: 252, jump: 764, weight: 1.12, airJumps: 1, airDashes: 1,
      stats: { atk: 4, spd: 3, def: 3, rng: 4, air: 2 },
      kit(el) {
        const A = m => AE(m, el);
        return {
          skills: [
            { id: 'S1', name: 'Huyết Trảm', cd: 0, cost: 0, variants: {
              n: A(M('Song Nguyệt', { dmg: 34, hits: 2, interval: 12, startup: 10, active: 18, recovery: 18, reach: 104, kbx: 170, lifesteal: 0.22, shake: 7 })),
              up: A(M('Nguyệt Thăng', { dir: 'up', pose: 'uppercut', dmg: 64, startup: 11, active: 8, recovery: 22, reach: 96, hitH: 124, yOff: -96, kbx: 90, kby: -560, launcher: true, lifesteal: 0.25, shake: 9 })),
              down: A(M('Liềm Quét', { dir: 'down', pose: 'reap', dmg: 56, startup: 12, active: 9, recovery: 22, reach: 120, hitH: 52, yOff: -30, kbx: 230, kby: -70, knockdown: true, lifesteal: 0.25, shake: 8 })),
              fwd: A(M('Huyết Bộ', { dir: 'fwd', type: 'dash', pose: 'dash', dmg: 72, startup: 9, active: 11, recovery: 20, reach: 110, moveX: 580, kbx: 300, lifesteal: 0.3, shake: 9 }))
            } },
            { id: 'S2', name: 'Huyết Ảnh', cd: 4, cost: 14, variants: {
              n: A(M('Huyết Nguyệt Trảm', { type: 'shot', pose: 'slashV', dmg: 0, startup: 13, active: 5, recovery: 20, proj: { speed: 640, r: 26, life: 1.3, dmg: 60, kind: 'crescent', kbx: 220, kby: -90, lifesteal: 0.2 } })),
              up: A(M('Huyết Vũ', { type: 'aoe', pose: 'cast', dmg: 70, startup: 20, active: 10, recovery: 24, aoe: { r: 120, atX: 170, atY: 0, life: 0.6, kind: 'bloodrain', lifesteal: 0.2 }, shake: 10 })),
              down: A(M('Huyết Trì', { type: 'field', pose: 'slam', dmg: 0, startup: 16, active: 8, recovery: 22, aoe: { r: 130, atX: 0, atY: 0, life: 2.4, kind: 'pool', tick: 0.5, dmg: 16, healOwner: 8 } })),
              fwd: A(M('Huyết Ảnh Bộ', { type: 'dash', pose: 'dash', dmg: 66, startup: 7, active: 10, recovery: 18, reach: 96, moveX: 640, teleport: 200, lifesteal: 0.25, shake: 8 }))
            } },
            { id: 'S3', name: 'Tế Lễ', cd: 8, cost: 0, variants: {
              n: A(M('Hiến Tế', { type: 'buff', pose: 'cast', dmg: 0, startup: 12, active: 6, recovery: 20, selfDmg: 60, buff: { atk: 0.35, shield: 40, time: 8 } })),
              up: A(M('Hút Sinh Lực', { type: 'grab', pose: 'cast', dmg: 54, startup: 14, active: 8, recovery: 24, reach: 96, heal: 90, lifesteal: 0.4, shake: 8 })),
              down: A(M('Huyết Khiên', { type: 'buff', pose: 'guard', dmg: 0, startup: 6, active: 20, recovery: 16, buff: { shield: 150, time: 5 } }))
            } }
          ],
          ult: { id: 'ULT', name: 'Huyết Nguyệt Giáng', cost: 100, cd: 1, variants: {
            n: A(M('Huyết Nguyệt', { type: 'aoe', pose: 'reap', dmg: 235, startup: 30, active: 18, recovery: 32, aoe: { r: 180, atX: 190, atY: 0, life: 0.9, kind: 'bloodmoon' }, kbx: 400, kby: -360, lifesteal: 0.35, shake: 22, hitstop: 14, invuln: true })),
            up: A(M('Nguyệt Thực', { type: 'field', pose: 'cast', dmg: 0, startup: 28, active: 20, recovery: 30, aoe: { r: 380, atX: 100, atY: -60, life: 1.8, kind: 'bloodstorm', tick: 0.18, dmg: 26, healOwner: 6 }, shake: 18, invuln: true })),
            down: A(M('Huyết Nộ', { type: 'aoe', pose: 'slam', dmg: 215, startup: 26, active: 18, recovery: 30, aoe: { r: 250, atX: 0, atY: 0, life: 0.9, kind: 'bloodnova' }, kbx: 480, kby: -340, heal: 140, lifesteal: 0.2, shake: 20, hitstop: 12, invuln: true }))
          } }
        };
      }
    }
  };

  // ---------- SINH NHÂN VẬT ----------
  const CHARS = {};
  const ROSTER = [];
  const archIds = Object.keys(ARCH);
  const elIds = Object.keys(ELEMENTS);

  for (const a of archIds) {
    for (const e of elIds) {
      const arch = ARCH[a], el = ELEMENTS[e];
      const id = `${a}_${e}`;
      const hpMul = el.hpMul || 1;
      const kit = arch.kit(el);
      CHARS[id] = {
        id,
        name: `${el.name} ${arch.name}`,
        title: `${arch.title} ${el.title}`,
        arch: a, element: e,
        color: el.color, color2: el.color2, eye: el.eye,
        hp: Math.round(arch.hp * hpMul),
        speed: arch.speed + (el.speed || 0),
        jump: arch.jump,
        weight: arch.weight,
        airJumps: arch.airJumps,
        airDashes: arch.airDashes + (el.airDashes || 0),
        build: arch.build,
        weapon: arch.weapon, cloth: arch.cloth,
        amb: el.amb,
        bio: `${arch.title.charAt(0).toUpperCase() + arch.title.slice(1)} mang sức mạnh ${el.title}. ${el.desc}`,
        stats: arch.stats,
        skills: kit.skills,
        ult: kit.ult
      };
      ROSTER.push(id);
    }
  }


  // ---------- VŨ KHÍ BỔ TRỢ ----------
  const WEAPONS = {
    none: { id: 'none', name: 'Không dùng', icon: '∅', color: '#8ba0bd',
      desc: 'Không cộng, không trừ. Giữ đúng bản sắc gốc của đấu sĩ.',
      mods: {}, synergy: {}, badFor: [] },
    katana: { id: 'katana', name: 'Trường kiếm', icon: '⚔', color: '#dfeaf5',
      desc: 'Lưỡi dài, đòn hiểm. Đổi tốc độ lấy tầm với.',
      mods: { dmg: 1.07, reach: 1.08, recovery: 1.06 }, synergy: { kiem: 0.04 }, badFor: [] },
    twin_blades: { id: 'twin_blades', name: 'Song đoản đao', icon: '⚔⚔', color: '#c9b3ff',
      desc: 'Ra đòn dồn dập, mỗi hit nhẹ hơn.',
      mods: { dmg: 0.91, recovery: 0.90, def: 0.96 }, synergy: { dao: 0.05 }, badFor: ['quyen', 'liem'] },
    greatsword: { id: 'greatsword', name: 'Đại kiếm', icon: '🗡', color: '#ffb066',
      desc: 'Một nhát nặng, chậm nhưng phá thế.',
      mods: { dmg: 1.18, speed: 0.88, recovery: 1.12 }, synergy: { kiem: 0.04, quyen: 0.03 }, badFor: ['cung', 'dao'] },
    spear: { id: 'spear', name: 'Trường thương', icon: '➶', color: '#9fe0b0',
      desc: 'Giữ khoảng cách, đâm xuyên.',
      mods: { reach: 1.18, dmg: 1.05, speed: 0.93, recovery: 1.05 }, synergy: { kiem: 0.03, quyen: 0.03 }, badFor: [] },
    bow: { id: 'bow', name: 'Cung chiến', icon: '➹', color: '#7dffc4',
      desc: 'Tên bay nhanh, cận chiến yếu.',
      mods: { projSpeed: 1.20, projReach: 1.15, meleeDmg: 0.88, hp: 0.95 }, synergy: { cung: 0.05 }, badFor: ['quyen', 'dao', 'liem'] },
    staff: { id: 'staff', name: 'Pháp trượng', icon: '✦', color: '#c9a8ff',
      desc: 'Chiêu mạnh hơn, đánh thường yếu.',
      mods: { skillPower: 1.14, energyGain: 1.06, basicDmg: 0.92, speed: 0.95 }, synergy: { phap: 0.05 }, badFor: ['quyen', 'dao'] },
    scythe: { id: 'scythe', name: 'Lưỡi hái', icon: '☾', color: '#ff85a3',
      desc: 'Hút máu mỗi đòn, đổi lại chậm và ít máu.',
      mods: { lifesteal: 0.06, recovery: 1.07, hp: 0.96 }, synergy: { liem: 0.05 }, badFor: [] },
    gauntlets: { id: 'gauntlets', name: 'Quyền giáp', icon: '✊', color: '#ff9a55',
      desc: 'Đấm đau, đỡ tốt, tầm ngắn.',
      mods: { basicDmg: 1.12, parry: 0.08, reach: 0.82 }, synergy: { quyen: 0.05 }, badFor: ['cung'] }
  };

  const ELEM_WEAPON = {
    loi: { twin_blades: 0.03, katana: 0.02 },
    hoa: { greatsword: 0.03, gauntlets: 0.02 },
    bang: { spear: 0.03, staff: 0.02 },
    phong: { twin_blades: 0.03, bow: 0.02 },
    huyet: { scythe: 0.04, greatsword: 0.02 },
    quang: { staff: 0.03, katana: 0.02 }
  };

  function weaponScore(c, w) {
    const syn = (w.synergy && w.synergy[c.arch]) || 0;
    const el = (ELEM_WEAPON[c.element] && ELEM_WEAPON[c.element][w.id]) || 0;
    return syn + el;
  }

  function weaponInfo(charId, weaponId) {
    const c = CHARS[charId];
    const w = WEAPONS[weaponId] || WEAPONS.none;
    if (!c) return { weapon: w, score: 0, label: 'Trung tính', note: '' };
    const score = weaponScore(c, w);
    let label = 'Trung tính';
    if (w.id !== 'none') {
      if (w.badFor && w.badFor.indexOf(c.arch) >= 0) label = 'Không khuyến nghị';
      else if (score >= 0.05) label = 'Rất hợp';
      else if (score >= 0.02) label = 'Hợp';
    }
    return { weapon: w, score, label, note: weaponNote(c, w, label) };
  }

  function weaponNote(c, w, label) {
    if (w.id === 'none') return 'Giữ nguyên chỉ số gốc, không đánh đổi.';
    if (label === 'Không khuyến nghị') return 'Vũ khí này làm yếu đúng sở trường của ' + c.name + '.';
    if (label === 'Rất hợp') return w.name + ' cộng hưởng với ' + c.title + ': ' + w.desc;
    if (label === 'Hợp') return 'Dùng được, hợp với nhịp đánh của ' + c.name + '.';
    return 'Dùng được nhưng không có cộng hưởng riêng.';
  }

  function finalStats(charId, weaponId) {
    const c = CHARS[charId];
    const w = (WEAPONS[weaponId] || WEAPONS.none);
    if (!c) return null;
    const m = w.mods || {};
    const bonus = 1 + weaponScore(c, w);
    const hp = Math.round(c.hp * (m.hp || 1));
    const speed = Math.round(c.speed * (m.speed || 1) * (bonus > 1 && w.id === 'twin_blades' ? 1.02 : 1));
    const dmg = (m.dmg || 1) * bonus;
    const reach = (m.reach || 1) * (1 + Math.max(0, bonus - 1) * 0.5);
    return {
      hp, speed, dmg: +dmg.toFixed(3), reach: +reach.toFixed(3),
      recovery: m.recovery || 1, skillPower: (m.skillPower || 1) * bonus,
      energyGain: m.energyGain || 1, lifesteal: m.lifesteal || 0,
      parry: m.parry || 0, def: m.def || 1,
      projSpeed: m.projSpeed || 1, projReach: m.projReach || 1,
      basicDmg: m.basicDmg || 1, meleeDmg: m.meleeDmg || 1
    };
  }

  function cloneMove(m) {
    if (!m) return m;
    const o = Object.assign({}, m);
    if (m.proj) o.proj = Object.assign({}, m.proj);
    if (m.aoe) o.aoe = Object.assign({}, m.aoe);
    if (m.buff) o.buff = Object.assign({}, m.buff);
    return o;
  }

  function tuneMove(m, st, w, isSkill) {
    const o = cloneMove(m);
    let dmgMul = st.dmg;
    if (isSkill) dmgMul *= st.skillPower;
    else dmgMul *= st.basicDmg;
    if (w.id === 'bow') dmgMul *= st.meleeDmg;
    o.dmg = Math.max(1, Math.round((o.dmg || 0) * dmgMul));
    o.reach = Math.round((o.reach || 70) * st.reach);
    o.startup = Math.max(2, Math.round((o.startup || 5) * st.recovery));
    o.recovery = Math.max(2, Math.round((o.recovery || 10) * st.recovery));
    if (o.proj) {
      o.proj.speed = Math.round((o.proj.speed || 700) * st.projSpeed);
      o.proj.life = +((o.proj.life || 1) * st.projReach).toFixed(2);
      if (o.proj.dmg) o.proj.dmg = Math.max(1, Math.round(o.proj.dmg * dmgMul));
    }
    if (o.aoe && o.aoe.dmg) o.aoe.dmg = Math.max(1, Math.round(o.aoe.dmg * dmgMul));
    if (st.lifesteal) o.lifesteal = Math.max(o.lifesteal || 0, st.lifesteal);
    return o;
  }

  // Áp vũ khí vào một Fighter instance. Không sửa object gốc trong CHARS.
  function applyWeapon(f, weaponId) {
    const w = WEAPONS[weaponId] || WEAPONS.none;
    f.weaponId = w.id;
    f.weaponInfo = weaponInfo(f.char.id, w.id);
    if (w.id === 'none') return f;
    const st = finalStats(f.char.id, w.id);
    const c = Object.assign({}, f.char, { speed: st.speed });
    c.skills = f.char.skills.map(s => ({
      id: s.id, name: s.name, cd: s.cd, cost: s.cost,
      variants: Object.keys(s.variants).reduce((acc, k) => { acc[k] = tuneMove(s.variants[k], st, w, true); return acc; }, {})
    }));
    c.ult = Object.assign({}, f.char.ult, {
      variants: Object.keys(f.char.ult.variants).reduce((acc, k) => {
        acc[k] = tuneMove(f.char.ult.variants[k], st, w, true); return acc;
      }, {})
    });
    f.char = c;
    f.maxHp = st.hp; f.hp = st.hp;
    f.basic = Object.keys(f.basic).reduce((acc, k) => { acc[k] = tuneMove(f.basic[k], st, w, false); return acc; }, {});
    f.basicString = f.basicString.map(m => tuneMove(m, st, w, false));
    f.comboMove = tuneMove(f.comboMove, st, w, false);
    return f;
  }

  // ---------- ĐẤU TRƯỜNG ----------
  const MAPS = {
    rooftop: { id: 'rooftop', name: 'Sân Thượng Đêm', sub: 'Mưa · đèn thành phố', accent: '#5fb3ff', sky: ['#04060d', '#0a1224', '#101c33'], amb: 'rain', width: 1900, desc: 'Mái nhà cao tầng giữa màn mưa. Sàn ướt phản chiếu mọi tia sáng.', tags: ['Đêm', 'Mưa', 'Phản chiếu'] },
    shrine: { id: 'shrine', name: 'Đền Cổ', sub: 'Đèn lồng · cánh hoa', accent: '#ff9d5c', sky: ['#0a0608', '#1a0d12', '#2a1418'], amb: 'petal', width: 1800, desc: 'Sân đá của một ngôi đền bỏ hoang. Đèn lồng đỏ và cánh hoa bay trong gió.', tags: ['Cổ', 'Ấm', 'Hoa'] },
    forge: { id: 'forge', name: 'Lò Rèn', sub: 'Than hồng · búa nện', accent: '#ff7a2f', sky: ['#080404', '#1c0a06', '#301208'], amb: 'ember', width: 1750, desc: 'Xưởng rèn dưới lòng đất. Tàn lửa bốc lên từ sàn gang nóng.', tags: ['Lửa', 'Công nghiệp', 'Tàn lửa'] },
    void: { id: 'void', name: 'Hư Không', sub: 'Tinh vân · pha lê', accent: '#b06bff', sky: ['#05030c', '#0d0720', '#180b33'], amb: 'star', width: 2000, desc: 'Mảnh đất trôi giữa tinh vân tím. Pha lê vỡ lơ lửng quanh đấu trường.', tags: ['Vũ trụ', 'Tím', 'Pha lê'] },
    storm: { id: 'storm', name: 'Đỉnh Bão', sub: 'Sấm chớp · mây đen', accent: '#6fd6ff', sky: ['#02040a', '#0a1220', '#12202f'], amb: 'rain', width: 1850, desc: 'Đỉnh núi chọc trời trong cơn bão. Sấm đánh xuống ngẫu nhiên.', tags: ['Bão', 'Sét', 'Nguy hiểm'] },
    abyss: { id: 'abyss', name: 'Vực Thẳm', sub: 'Nham thạch · tro tàn', accent: '#ff5a3c', sky: ['#080303', '#170705', '#250c08'], amb: 'ember', width: 1950, desc: 'Bờ vực nham thạch. Từng đợt nhiệt bốc lên từ khe đất.', tags: ['Nham thạch', 'Tro', 'Nóng'] }
  };
  const MAPLIST = ['rooftop', 'shrine', 'forge', 'void', 'storm', 'abyss'];

  const DIRS = [
    { k: 'n', label: 'Trung tính', short: 'N', icon: '·' },
    { k: 'up', label: 'Giữ ↑', short: '↑', icon: '↑' },
    { k: 'down', label: 'Giữ ↓', short: '↓', icon: '↓' },
    { k: 'fwd', label: 'Giữ →', short: '→', icon: '→' }
  ];

  window.HA = window.HA || {};
  window.HA.CHARS = CHARS;
  window.HA.MAPS = MAPS;
  window.HA.ROSTER = ROSTER;
  window.HA.MAPLIST = MAPLIST;
  window.HA.DIRS = DIRS;
  window.HA.ELEMENTS = ELEMENTS;
  window.HA.WEAPONS = WEAPONS;
  window.HA.weaponInfo = weaponInfo;
  window.HA.finalStats = finalStats;
  window.HA.applyWeapon = applyWeapon;
  window.HA.cloneMove = cloneMove;
})();
