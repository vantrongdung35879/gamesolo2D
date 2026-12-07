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



  // ---------- 6 NGUYÊN TỐ MỚI ----------
  Object.assign(ELEMENTS, {
    tho: { id: 'tho', name: 'Thổ', title: 'đất đá', color: '#d9a05b', color2: '#5a3a18', eye: '#ffe9c9',
      dmgMul: 1.02, hpMul: 1.12, speed: -12, kbResist: 0.35, amb: 'dust',
      desc: 'Máu cao, chịu đẩy tốt, đổi lại chậm hơn.' },
    thuy: { id: 'thuy', name: 'Thủy', title: 'nước', color: '#4fc3ff', color2: '#0d4a6b', eye: '#e8f8ff',
      dmgMul: 0.98, speed: 10, pull: 0.4, amb: 'water',
      desc: 'Đòn trúng kéo đối thủ lại gần thay vì đẩy ra.' },
    anh: { id: 'anh', name: 'Ảnh', title: 'bóng tối', color: '#a07dff', color2: '#2a1152', eye: '#efe6ff',
      dmgMul: 1.0, speed: 16, hpMul: 0.96, invulnDash: 0.16, amb: 'shadow',
      desc: 'Lướt có khung vô hình ngắn, nhanh nhưng máu thấp.' },
    hukhong: { id: 'hukhong', name: 'Hư Không', title: 'khe nứt', color: '#ff6bd6', color2: '#4a0d3a', eye: '#ffe6fa',
      dmgMul: 1.06, hpMul: 0.95, pull: 0.55, amb: 'void',
      desc: 'Kéo mục tiêu vào tâm, sát thương cao nhưng máu thấp.' },
    moc: { id: 'moc', name: 'Mộc', title: 'rừng xanh', color: '#7ed957', color2: '#1e4a12', eye: '#eeffe0',
      dmgMul: 0.97, hpMul: 1.05, healOnHit: 5, amb: 'leaf',
      desc: 'Hồi một ít máu mỗi đòn trúng, bền trong trận dài.' },
    kim: { id: 'kim', name: 'Kim', title: 'kim loại', color: '#e8eef7', color2: '#4a5568', eye: '#ffffff',
      dmgMul: 1.0, hpMul: 1.03, defMul: 0.9, parryBonus: 0.05, amb: 'metal',
      desc: 'Giảm sát thương nhận, cửa sổ parry rộng hơn.' }
  });

  // ---------- 12 ĐẤU SĨ THIẾT KẾ RIÊNG ----------
  const HK = (name, type, pose, dmg, su, ac, rec, reach, extra) =>
    M(name, Object.assign({ type, pose, dmg, startup: su, active: ac, recovery: rec, reach }, extra || {}));

  const HEROES = [
    {
      id: 'son_ve', name: 'Sơn Vệ', title: 'chiến binh thành lũy', arch: 'quyen', element: 'tho',
      role: 'Tank', weapon: 'hammer', cloth: 'cape', build: 1.34, hp: 1520, speed: 192, jump: 672,
      weight: 1.55, airJumps: 0, airDashes: 0, stats: { atk: 4, spd: 2, def: 5, rng: 2, air: 1 },
      bio: 'Cựu hộ vệ cổng thành, mang chiến chùy đá và tấm khiên nứt. Anh không né — anh đứng yên và để đối thủ mệt trước.',
      sig: 'Đỡ đòn tốt nhất đội hình, phản công bằng chấn địa.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Búa Đá', cd: 0, cost: 0, variants: {
            n: A(HK('Trọng Búa', 'punch', 'slam', 46, 12, 10, 22, 96, { kbx: 240, shake: 10 })),
            up: A(HK('Búa Ngược', 'punch', 'uppercut', 82, 14, 9, 26, 90, { kby: -540, launcher: true, hitH: 122, yOff: -98, shake: 12 })),
            down: A(HK('Địa Búa', 'punch', 'slam', 74, 16, 9, 28, 104, { knockdown: true, hitH: 52, yOff: -26, kbx: 260, shake: 14 })),
            fwd: A(HK('Húc Khiên', 'dash', 'punch', 66, 10, 10, 24, 84, { moveX: 420, armor: true, kbx: 330, shake: 10 }))
          } },
          { id: 'S2', name: 'Thành Lũy', cd: 4, cost: 14, variants: {
            n: A(HK('Chấn Địa', 'aoe', 'slam', 68, 18, 10, 26, 0, { aoe: { r: 150, atX: 0, atY: 0, life: 0.5, kind: 'shock' }, kbx: 300, shake: 12 })),
            up: A(HK('Đá Nhô', 'aoe', 'slam', 76, 16, 10, 24, 0, { aoe: { r: 92, atX: 150, atY: 0, life: 0.45, kind: 'spikes' }, kby: -480, launcher: true, shake: 12 })),
            down: A(HK('Tường Đá', 'buff', 'guard', 0, 12, 6, 20, 0, { buff: { shield: 120, atk: 0.08, time: 7 } })),
            fwd: A(HK('Địa Hành', 'dash', 'dash', 58, 8, 10, 22, 80, { moveX: 540, armor: true, kbx: 280 }))
          } },
          { id: 'S3', name: 'Thạch Giáp', cd: 8, cost: 20, variants: {
            n: A(HK('Thạch Giáp', 'buff', 'cast', 0, 14, 6, 22, 0, { buff: { shield: 100, atk: 0.16, time: 7 } })),
            up: A(HK('Phản Chấn', 'buff', 'guard', 0, 6, 18, 18, 0, { buff: { counter: 100, time: 0.7 } })),
            down: A(HK('Gai Đá', 'field', 'slam', 0, 16, 8, 24, 0, { aoe: { r: 124, atX: 62, atY: 0, life: 2.0, kind: 'static', tick: 0.45, dmg: 17 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Thành Trì Sụp Đổ', cost: 100, cd: 1, variants: {
          n: A(HK('Cột Đá Giáng', 'aoe', 'cast', 252, 34, 16, 34, 0, { aoe: { r: 160, atX: 180, atY: 0, life: 0.9, kind: 'pillar', delay: 0.5 }, kbx: 420, kby: -360, shake: 24, hitstop: 16, invuln: true })),
          up: A(HK('Mưa Đá', 'field', 'cast', 0, 30, 20, 30, 0, { aoe: { r: 360, atX: 90, atY: -40, life: 1.6, kind: 'meteors', tick: 0.2, dmg: 30 }, shake: 18, invuln: true })),
          down: A(HK('Nứt Nền', 'aoe', 'slam', 224, 28, 18, 32, 0, { aoe: { r: 280, atX: 0, atY: 0, life: 0.9, kind: 'rift' }, kbx: 520, kby: -300, shake: 22, hitstop: 14, invuln: true }))
        } }
      }; }
    },
    {
      id: 'dia_nha', name: 'Địa Nha', title: 'thợ săn lòng đất', arch: 'quyen', element: 'tho',
      role: 'Grappler', weapon: 'gauntlets', cloth: 'scarf', build: 1.22, hp: 1380, speed: 208, jump: 700,
      weight: 1.4, airJumps: 0, airDashes: 0, stats: { atk: 5, spd: 3, def: 4, rng: 1, air: 1 },
      bio: 'Kẻ săn mồi dưới lòng đất, rình rập rồi trồi lên đúng lúc. Cận chiến của hắn là một cái bẫy, không phải một đòn đánh.',
      sig: 'Chụp từ dưới đất, hất tung rồi kéo vào góc.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Móng Đất', cd: 0, cost: 0, variants: {
            n: A(HK('Vuốt Đất', 'slash', 'slashH', 30, 7, 8, 14, 84, { hits: 2, interval: 8, kbx: 120 })),
            up: A(HK('Hất Đất', 'punch', 'uppercut', 80, 12, 9, 24, 88, { kby: -560, launcher: true, hitH: 120, yOff: -96 })),
            down: A(HK('Móc Đất', 'slash', 'slam', 72, 14, 9, 26, 96, { knockdown: true, hitH: 54, yOff: -28, kbx: 240 })),
            fwd: A(HK('Đào Xuyên', 'dash', 'dash', 60, 8, 10, 22, 86, { moveX: 500, invuln: true, kbx: 260 }))
          } },
          { id: 'S2', name: 'Bắt Đất', cd: 5, cost: 16, variants: {
            n: A(HK('Chụp Đất', 'grab', 'punch', 118, 12, 6, 30, 92, { kbx: 420, kby: -260, shake: 12 })),
            up: A(HK('Trồi Lên', 'aoe', 'slam', 84, 16, 10, 26, 0, { aoe: { r: 96, atX: 120, atY: 0, life: 0.5, kind: 'spikes' }, kby: -520, launcher: true, shake: 12 })),
            down: A(HK('Địa Lao', 'aoe', 'slam', 70, 16, 10, 26, 0, { aoe: { r: 180, atX: 0, atY: 0, life: 0.5, kind: 'shock' }, kbx: 300, shake: 14 })),
            fwd: A(HK('Đào Bắt', 'grab', 'dash', 128, 10, 8, 30, 110, { teleport: 170, kbx: 440, kby: -300, shake: 13 }))
          } },
          { id: 'S3', name: 'Da Đá', cd: 8, cost: 20, variants: {
            n: A(HK('Da Đá', 'buff', 'cast', 0, 14, 6, 22, 0, { buff: { shield: 90, atk: 0.14, time: 6 } })),
            up: A(HK('Gầm Đất', 'buff', 'cast', 0, 12, 6, 20, 0, { buff: { atk: 0.32, speed: 0.1, time: 5 } })),
            down: A(HK('Bẫy Sụt', 'field', 'slam', 0, 14, 8, 24, 0, { aoe: { r: 130, atX: 40, atY: 0, life: 2.2, kind: 'static', tick: 0.4, dmg: 18 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Địa Nha Trấn', cost: 100, cd: 1, variants: {
          n: A(HK('Nanh Đất', 'aoe', 'slam', 246, 32, 16, 34, 0, { aoe: { r: 170, atX: 170, atY: 0, life: 0.9, kind: 'meteor', delay: 0.45 }, kbx: 440, kby: -340, shake: 24, hitstop: 16, invuln: true })),
          up: A(HK('Đất Sụp', 'field', 'cast', 0, 30, 20, 30, 0, { aoe: { r: 380, atX: 70, atY: 0, life: 1.7, kind: 'meteors', tick: 0.19, dmg: 31 }, shake: 18, invuln: true })),
          down: A(HK('Hố Đen Đất', 'aoe', 'slam', 218, 28, 18, 32, 0, { aoe: { r: 290, atX: 0, atY: 0, life: 0.9, kind: 'rift' }, kbx: 500, kby: -380, shake: 22, invuln: true }))
        } }
      }; }
    },
    {
      id: 'hai_vu', name: 'Hải Vũ', title: 'kiếm vũ thủy triều', arch: 'kiem', element: 'thuy',
      role: 'Rushdown', weapon: 'katana', cloth: 'scarf', build: 0.98, hp: 980, speed: 302, jump: 830,
      weight: 0.95, airJumps: 1, airDashes: 2, stats: { atk: 3, spd: 5, def: 2, rng: 3, air: 5 },
      bio: 'Kiếm sĩ của những con sóng, vào ra như thủy triều. Cô đổi máu lấy nhịp, và luôn là người ra đòn trước.',
      sig: 'Lướt nước liên hoàn, kéo đối thủ vào combo.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Thủy Trảm', cd: 0, cost: 0, variants: {
            n: A(HK('Tam Liên', 'slash', 'slashH', 27, 7, 22, 14, 92, { hits: 3, interval: 8, kbx: 110 })),
            up: A(HK('Thủy Thăng', 'slash', 'uppercut', 70, 9, 8, 20, 86, { kby: -540, launcher: true, hitH: 118, yOff: -96 })),
            down: A(HK('Sóng Quét', 'slash', 'slam', 60, 11, 7, 22, 96, { knockdown: true, hitH: 50, yOff: -28, kbx: 220 })),
            fwd: A(HK('Lướt Nước', 'dash', 'dash', 74, 7, 10, 18, 100, { moveX: 660, invuln: true, kbx: 280 }))
          } },
          { id: 'S2', name: 'Triều Dâng', cd: 3, cost: 12, variants: {
            n: A(HK('Chưởng Sóng', 'shot', 'shoot', 0, 12, 4, 20, 0, { proj: { speed: 640, r: 20, life: 1.2, dmg: 58, kind: 'wave', kbx: 180 } })),
            up: A(HK('Xoáy Nước', 'aoe', 'cast', 78, 16, 10, 24, 0, { aoe: { r: 112, atX: 40, atY: -80, life: 0.45, kind: 'nova' }, kby: -460, launcher: true, shake: 12 })),
            down: A(HK('Sóng Địa', 'aoe', 'slam', 66, 14, 10, 24, 0, { aoe: { r: 130, atX: 120, atY: 0, life: 0.5, kind: 'shock' }, kbx: 260, shake: 11 })),
            fwd: A(HK('Kéo Dòng', 'grab', 'thrust', 84, 9, 6, 26, 104, { kbx: 220, kby: -220 }))
          } },
          { id: 'S3', name: 'Thủy Thân', cd: 7, cost: 18, variants: {
            n: A(HK('Thủy Thân', 'buff', 'cast', 0, 10, 6, 18, 0, { buff: { speed: 0.25, dodge: 0.8, time: 3 } })),
            up: A(HK('Mưa Phun', 'field', 'cast', 0, 14, 8, 22, 0, { aoe: { r: 140, atX: 60, atY: 0, life: 2.0, kind: 'static', tick: 0.36, dmg: 16 } })),
            down: A(HK('Phản Thủy', 'buff', 'guard', 0, 6, 16, 16, 0, { buff: { counter: 80, time: 0.65 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Hải Triều Trảm', cost: 100, cd: 1, variants: {
          n: A(HK('Cột Sóng', 'aoe', 'cast', 238, 32, 16, 32, 0, { aoe: { r: 150, atX: 190, atY: 0, life: 0.9, kind: 'pillar', delay: 0.45 }, kbx: 380, kby: -380, shake: 22, hitstop: 15, invuln: true })),
          up: A(HK('Bão Biển', 'field', 'cast', 0, 28, 20, 28, 0, { aoe: { r: 420, atX: 100, atY: -50, life: 1.6, kind: 'storm', tick: 0.16, dmg: 25 }, shake: 18, invuln: true })),
          down: A(HK('Triều Cuốn', 'aoe', 'slam', 214, 26, 18, 30, 0, { aoe: { r: 300, atX: 0, atY: 0, life: 0.85, kind: 'nova' }, kbx: 480, kby: -320, shake: 20, invuln: true }))
        } }
      }; }
    },
    {
      id: 'lam_trieu', name: 'Lam Triều', title: 'hộ vệ biển sâu', arch: 'liem', element: 'thuy',
      role: 'Mid-range', weapon: 'spear', cloth: 'cloak', build: 1.04, hp: 1120, speed: 250, jump: 770,
      weight: 1.08, airJumps: 1, airDashes: 1, stats: { atk: 3, spd: 3, def: 4, rng: 5, air: 2 },
      bio: 'Người giữ cửa biển, chiến đấu bằng tam xoa giữ khoảng cách. Mỗi bước tiến của đối thủ là một bước lùi có tính toán.',
      sig: 'Giữ tầm, xoáy nước kéo đối thủ vào vùng khóa.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Tam Xoa', cd: 0, cost: 0, variants: {
            n: A(HK('Ba Mũi', 'slash', 'thrust', 26, 8, 20, 16, 112, { hits: 3, interval: 7, kbx: 100 })),
            up: A(HK('Đâm Ngược', 'slash', 'uppercut', 78, 10, 8, 22, 104, { kby: -540, launcher: true, hitH: 120, yOff: -98 })),
            down: A(HK('Quét Thấp', 'slash', 'slam', 68, 12, 8, 24, 120, { knockdown: true, hitH: 52, yOff: -26, kbx: 230 })),
            fwd: A(HK('Đâm Lao', 'dash', 'thrust', 72, 9, 10, 22, 122, { moveX: 560, kbx: 300 }))
          } },
          { id: 'S2', name: 'Xoáy Biển', cd: 4, cost: 14, variants: {
            n: A(HK('Xoáy Nước', 'shot', 'cast', 0, 13, 4, 22, 0, { proj: { speed: 520, r: 24, life: 1.3, dmg: 62, kind: 'orb', kbx: 160 } })),
            up: A(HK('Cột Nước', 'aoe', 'cast', 80, 18, 10, 26, 0, { aoe: { r: 92, atX: 160, atY: 0, life: 0.5, kind: 'pillar', delay: 0.2 }, kby: -480, launcher: true, shake: 12 })),
            down: A(HK('Vũng Xoáy', 'field', 'slam', 0, 16, 8, 24, 0, { aoe: { r: 152, atX: 60, atY: 0, life: 2.4, kind: 'static', tick: 0.4, dmg: 15 } })),
            fwd: A(HK('Kéo Xoáy', 'grab', 'thrust', 88, 11, 6, 28, 112, { kbx: 200, kby: -240 }))
          } },
          { id: 'S3', name: 'Hộ Triều', cd: 8, cost: 20, variants: {
            n: A(HK('Khiên Nước', 'buff', 'cast', 0, 14, 6, 22, 0, { buff: { shield: 100, atk: 0.1, time: 6 } })),
            up: A(HK('Sóng Đẩy', 'aoe', 'slam', 60, 14, 10, 24, 0, { aoe: { r: 150, atX: 40, atY: 0, life: 0.45, kind: 'shock' }, kbx: 440, shake: 12 })),
            down: A(HK('Dòng Chảy', 'buff', 'cast', 0, 12, 6, 20, 0, { buff: { speed: 0.2, shield: 40, time: 5 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Đại Hải Triều', cost: 100, cd: 1, variants: {
          n: A(HK('Thủy Trụ', 'aoe', 'cast', 242, 32, 16, 32, 0, { aoe: { r: 170, atX: 180, atY: 0, life: 0.9, kind: 'pillar', delay: 0.5 }, kbx: 400, kby: -340, shake: 22, hitstop: 15, invuln: true })),
          up: A(HK('Bão Tố', 'field', 'cast', 0, 30, 20, 30, 0, { aoe: { r: 400, atX: 80, atY: -40, life: 1.7, kind: 'storm', tick: 0.17, dmg: 26 }, shake: 18, invuln: true })),
          down: A(HK('Triều Dữ', 'aoe', 'slam', 220, 28, 18, 32, 0, { aoe: { r: 300, atX: 0, atY: 0, life: 0.9, kind: 'nova' }, kbx: 540, kby: -300, shake: 21, invuln: true }))
        } }
      }; }
    },
    {
      id: 'da_anh', name: 'Dạ Ảnh', title: 'sát thủ bóng tối', arch: 'dao', element: 'anh',
      role: 'Assassin', weapon: 'twin_blades', cloth: 'scarf', build: 0.94, hp: 900, speed: 320, jump: 860,
      weight: 0.88, airJumps: 2, airDashes: 2, stats: { atk: 4, spd: 5, def: 1, rng: 2, air: 5 },
      bio: 'Không ai thấy mặt hắn, chỉ thấy hai lưỡi đao lóe lên rồi tắt. Hắn thắng bằng một nhát, hoặc không thắng.',
      sig: 'Dịch chuyển sau lưng, đâm lén nhưng hở người khi hụt.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Ảnh Đao', cd: 0, cost: 0, variants: {
            n: A(HK('Chém Kép', 'slash', 'slashH', 28, 6, 16, 12, 82, { hits: 2, interval: 7, kbx: 100 })),
            up: A(HK('Ảnh Hất', 'slash', 'uppercut', 72, 8, 8, 20, 80, { kby: -560, launcher: true, hitH: 118, yOff: -96 })),
            down: A(HK('Chém Gót', 'slash', 'slam', 64, 10, 7, 20, 90, { knockdown: true, hitH: 48, yOff: -26, kbx: 210 })),
            fwd: A(HK('Ảnh Bộ', 'dash', 'dash', 70, 6, 10, 16, 92, { teleport: 220, invuln: true, kbx: 260 }))
          } },
          { id: 'S2', name: 'Bóng Tối', cd: 3, cost: 12, variants: {
            n: A(HK('Phi Đao', 'shot', 'shoot', 0, 11, 4, 18, 0, { proj: { speed: 920, r: 12, life: 1.0, dmg: 52, kind: 'crescent', kbx: 160 } })),
            up: A(HK('Ảnh Phân Thân', 'buff', 'cast', 0, 8, 6, 16, 0, { buff: { dodge: 1.2, speed: 0.15, time: 1.6 } })),
            down: A(HK('Bẫy Bóng', 'field', 'slam', 0, 12, 8, 20, 0, { aoe: { r: 120, atX: 50, atY: 0, life: 2.0, kind: 'static', tick: 0.34, dmg: 14 } })),
            fwd: A(HK('Đâm Lưng', 'dash', 'thrust', 92, 8, 8, 24, 88, { teleport: 230, kbx: 300, kby: -180, shake: 10 }))
          } },
          { id: 'S3', name: 'Ảnh Thuật', cd: 8, cost: 20, variants: {
            n: A(HK('Ẩn Thân', 'buff', 'cast', 0, 8, 6, 16, 0, { buff: { dodge: 1.6, speed: 0.2, time: 2 } })),
            up: A(HK('Đổi Bóng', 'dash', 'dash', 0, 6, 4, 18, 0, { teleport: 320, invuln: true })),
            down: A(HK('Khói Đen', 'aoe', 'slam', 40, 10, 10, 20, 0, { aoe: { r: 140, atX: 0, atY: 0, life: 0.5, kind: 'shock' }, slow: 0.5, slowTime: 1.6, kbx: 120 }))
          } }
        ],
        ult: { id: 'ULT', name: 'Vạn Ảnh Trảm', cost: 100, cd: 1, variants: {
          n: A(HK('Vạn Ảnh', 'field', 'cast', 0, 26, 18, 28, 0, { aoe: { r: 360, atX: 100, atY: -40, life: 1.5, kind: 'storm', tick: 0.12, dmg: 22 }, shake: 18, invuln: true })),
          up: A(HK('Nhất Kích', 'aoe', 'dash', 232, 26, 14, 30, 0, { aoe: { r: 150, atX: 120, atY: -40, life: 0.7, kind: 'nova' }, kbx: 420, kby: -320, shake: 22, hitstop: 16, invuln: true })),
          down: A(HK('Trảm Địa', 'aoe', 'slam', 208, 24, 16, 30, 0, { aoe: { r: 260, atX: 0, atY: 0, life: 0.8, kind: 'rift' }, kbx: 480, kby: -260, shake: 20, invuln: true }))
        } }
      }; }
    },
    {
      id: 'hac_vu', name: 'Hắc Vũ', title: 'vũ giả nguyệt thực', arch: 'liem', element: 'anh',
      role: 'Mix-up', weapon: 'scythe', cloth: 'cloak', build: 1.06, hp: 1020, speed: 268, jump: 800,
      weight: 1.0, airJumps: 1, airDashes: 2, stats: { atk: 4, spd: 3, def: 2, rng: 5, air: 4 },
      bio: 'Kẻ nhảy múa dưới trăng đen, lưỡi hái vẽ những vòng tròn không khép kín. Hắn không đuổi theo — hắn chờ bạn bước vào vòng.',
      sig: 'Đặt vùng bóng tối, ép đối thủ di chuyển theo ý mình.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Nguyệt Liềm', cd: 0, cost: 0, variants: {
            n: A(HK('Quét Liềm', 'slash', 'slashH', 42, 8, 8, 16, 108, { kbx: 150 })),
            up: A(HK('Liềm Hất', 'slash', 'uppercut', 80, 10, 9, 22, 104, { kby: -560, launcher: true, hitH: 122, yOff: -98 })),
            down: A(HK('Quét Chân', 'slash', 'slam', 68, 12, 8, 24, 116, { knockdown: true, hitH: 50, yOff: -26, kbx: 230 })),
            fwd: A(HK('Lao Liềm', 'dash', 'dash', 74, 8, 10, 20, 110, { moveX: 560, kbx: 300 }))
          } },
          { id: 'S2', name: 'Bẫy Bóng', cd: 4, cost: 15, variants: {
            n: A(HK('Vùng Tối', 'field', 'cast', 0, 14, 8, 24, 0, { aoe: { r: 160, atX: 70, atY: 0, life: 2.6, kind: 'static', tick: 0.38, dmg: 16 } })),
            up: A(HK('Trăng Lặn', 'aoe', 'cast', 84, 18, 10, 26, 0, { aoe: { r: 100, atX: 170, atY: 0, life: 0.5, kind: 'pillar', delay: 0.22 }, kby: -460, launcher: true, shake: 12 })),
            down: A(HK('Bóng Đè', 'aoe', 'slam', 70, 16, 10, 26, 0, { aoe: { r: 170, atX: 0, atY: 0, life: 0.5, kind: 'shock' }, kbx: 320, shake: 13 })),
            fwd: A(HK('Bóng Nhảy', 'dash', 'dash', 66, 7, 8, 18, 96, { teleport: 250, invuln: true, kbx: 240 }))
          } },
          { id: 'S3', name: 'Nguyệt Thực', cd: 8, cost: 20, variants: {
            n: A(HK('Nguyệt Ấn', 'buff', 'cast', 0, 12, 6, 20, 0, { buff: { atk: 0.26, speed: 0.08, time: 6 } })),
            up: A(HK('Màn Đêm', 'buff', 'cast', 0, 10, 6, 18, 0, { buff: { dodge: 0.9, speed: 0.2, time: 2.2 } })),
            down: A(HK('Hút Bóng', 'field', 'cast', 0, 14, 8, 22, 0, { aoe: { r: 130, atX: 40, atY: 0, life: 1.8, kind: 'static', tick: 0.35, dmg: 15, healOwner: 4 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Nguyệt Thực Diệt', cost: 100, cd: 1, variants: {
          n: A(HK('Trăng Đen', 'aoe', 'cast', 244, 32, 16, 32, 0, { aoe: { r: 170, atX: 180, atY: 0, life: 0.9, kind: 'meteor', delay: 0.5 }, kbx: 400, kby: -340, shake: 23, hitstop: 16, invuln: true })),
          up: A(HK('Mưa Bóng', 'field', 'cast', 0, 30, 20, 30, 0, { aoe: { r: 380, atX: 90, atY: -50, life: 1.7, kind: 'bloodstorm', tick: 0.18, dmg: 27 }, shake: 18, invuln: true })),
          down: A(HK('Vực Tối', 'aoe', 'slam', 216, 28, 18, 32, 0, { aoe: { r: 280, atX: 0, atY: 0, life: 0.9, kind: 'rift' }, kbx: 500, kby: -320, shake: 21, invuln: true }))
        } }
      }; }
    },
    {
      id: 'vong_tinh', name: 'Vọng Tinh', title: 'pháp sư hấp dẫn', arch: 'phap', element: 'hukhong',
      role: 'Zoner', weapon: 'staff', cloth: 'cloak', build: 1.0, hp: 980, speed: 236, jump: 760,
      weight: 0.95, airJumps: 1, airDashes: 1, stats: { atk: 4, spd: 2, def: 2, rng: 5, air: 3 },
      bio: 'Nhà thiên văn bị nuốt bởi chính chiếc kính của mình. Ông ta bẻ cong khoảng cách để giữ đối thủ ở đúng nơi mình muốn.',
      sig: 'Tạo vùng hút, kéo đối thủ vào tâm rồi khóa bằng tinh cầu.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Tinh Cầu', cd: 0, cost: 0, variants: {
            n: A(HK('Tinh Cầu', 'shot', 'cast', 0, 12, 4, 20, 0, { proj: { speed: 560, r: 22, life: 1.3, dmg: 60, kind: 'orb', kbx: 140 } })),
            up: A(HK('Cầu Nổ', 'aoe', 'cast', 78, 16, 10, 24, 0, { aoe: { r: 112, atX: 40, atY: -80, life: 0.45, kind: 'nova' }, kby: -460, launcher: true, shake: 12 })),
            down: A(HK('Cầu Đè', 'aoe', 'slam', 66, 14, 10, 24, 0, { aoe: { r: 140, atX: 130, atY: 0, life: 0.5, kind: 'shock' }, kbx: 260 })),
            fwd: A(HK('Dịch Cầu', 'dash', 'dash', 60, 8, 8, 20, 80, { teleport: 250, invuln: true, kbx: 220 }))
          } },
          { id: 'S2', name: 'Hấp Dẫn', cd: 4, cost: 15, variants: {
            n: A(HK('Lỗ Đen Nhỏ', 'field', 'cast', 0, 14, 8, 24, 0, { aoe: { r: 150, atX: 80, atY: 0, life: 2.2, kind: 'static', tick: 0.36, dmg: 15 } })),
            up: A(HK('Kéo Tinh', 'grab', 'cast', 90, 12, 6, 26, 122, { kbx: 180, kby: -240 })),
            down: A(HK('Vòng Hấp', 'aoe', 'cast', 70, 16, 10, 26, 0, { aoe: { r: 170, atX: 0, atY: 0, life: 0.55, kind: 'nova' }, kbx: 120, shake: 12 })),
            fwd: A(HK('Cổng Ngắn', 'dash', 'cast', 0, 8, 4, 18, 0, { teleport: 300, invuln: true }))
          } },
          { id: 'S3', name: 'Cổng Không', cd: 8, cost: 20, variants: {
            n: A(HK('Cổng Dịch', 'dash', 'cast', 0, 10, 4, 20, 0, { teleport: 340, invuln: true })),
            up: A(HK('Khiên Không', 'buff', 'cast', 0, 14, 6, 22, 0, { buff: { shield: 100, atk: 0.12, time: 6 } })),
            down: A(HK('Chậm Thời Gian', 'aoe', 'cast', 50, 16, 12, 24, 0, { aoe: { r: 180, atX: 0, atY: 0, life: 0.6, kind: 'nova' }, slow: 0.55, slowTime: 2.2, kbx: 80 }))
          } }
        ],
        ult: { id: 'ULT', name: 'Kỳ Điểm Kỳ Dị', cost: 100, cd: 1, variants: {
          n: A(HK('Kỳ Điểm', 'aoe', 'cast', 248, 34, 16, 34, 0, { aoe: { r: 170, atX: 180, atY: 0, life: 0.95, kind: 'pillar', delay: 0.55 }, kbx: 380, kby: -360, shake: 24, hitstop: 16, invuln: true })),
          up: A(HK('Mưa Sao', 'field', 'cast', 0, 30, 20, 30, 0, { aoe: { r: 420, atX: 90, atY: -60, life: 1.7, kind: 'storm', tick: 0.17, dmg: 27 }, shake: 18, invuln: true })),
          down: A(HK('Sụp Không Gian', 'aoe', 'slam', 224, 28, 18, 32, 0, { aoe: { r: 300, atX: 0, atY: 0, life: 0.9, kind: 'nova' }, kbx: 520, kby: -320, shake: 22, invuln: true }))
        } }
      }; }
    },
    {
      id: 'nghich_khong', name: 'Nghịch Không', title: 'kiếm khách khe nứt', arch: 'kiem', element: 'hukhong',
      role: 'Duelist', weapon: 'katana', cloth: 'cape', build: 1.02, hp: 1040, speed: 286, jump: 820,
      weight: 1.0, airJumps: 1, airDashes: 1, stats: { atk: 5, spd: 4, def: 2, rng: 3, air: 3 },
      bio: 'Kẻ đã chém rách một đường giữa hai thế giới và không thể khép nó lại. Mỗi nhát kiếm của hắn để lại một vết nứt biết nói.',
      sig: 'Đánh dấu mục tiêu, dịch chuyển qua khe nứt để nối combo.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Khe Nứt', cd: 0, cost: 0, variants: {
            n: A(HK('Chém Nứt', 'slash', 'slashH', 32, 7, 14, 14, 94, { hits: 2, interval: 8, kbx: 120 })),
            up: A(HK('Nứt Ngược', 'slash', 'uppercut', 78, 9, 8, 22, 90, { kby: -560, launcher: true, hitH: 120, yOff: -98 })),
            down: A(HK('Nứt Đất', 'slash', 'slam', 70, 11, 8, 24, 100, { knockdown: true, hitH: 50, yOff: -26, kbx: 240 })),
            fwd: A(HK('Xuyên Không', 'dash', 'dash', 80, 8, 10, 20, 98, { teleport: 260, invuln: true, kbx: 300 }))
          } },
          { id: 'S2', name: 'Dấu Không', cd: 3, cost: 13, variants: {
            n: A(HK('Phi Nứt', 'shot', 'thrust', 0, 12, 4, 20, 0, { proj: { speed: 900, r: 14, life: 1.1, dmg: 60, kind: 'pierce', kbx: 180 } })),
            up: A(HK('Nứt Trời', 'aoe', 'cast', 82, 18, 10, 26, 0, { aoe: { r: 96, atX: 170, atY: 0, life: 0.5, kind: 'pillar', delay: 0.2 }, kby: -480, launcher: true, shake: 12 })),
            down: A(HK('Nứt Địa', 'aoe', 'slam', 72, 14, 10, 24, 0, { aoe: { r: 150, atX: 100, atY: 0, life: 0.5, kind: 'shock' }, kbx: 280, shake: 12 })),
            fwd: A(HK('Dịch Chuyển', 'dash', 'cast', 0, 7, 4, 16, 0, { teleport: 310, invuln: true }))
          } },
          { id: 'S3', name: 'Không Ấn', cd: 7, cost: 20, variants: {
            n: A(HK('Không Ấn', 'buff', 'cast', 0, 12, 6, 20, 0, { buff: { atk: 0.3, speed: 0.1, time: 6 } })),
            up: A(HK('Phản Không', 'buff', 'guard', 0, 6, 16, 16, 0, { buff: { counter: 100, time: 0.7 } })),
            down: A(HK('Vùng Méo', 'field', 'cast', 0, 14, 8, 22, 0, { aoe: { r: 140, atX: 60, atY: 0, life: 2.0, kind: 'static', tick: 0.34, dmg: 16 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Nhất Kiếm Không Gian', cost: 100, cd: 1, variants: {
          n: A(HK('Nhất Kiếm', 'aoe', 'cast', 256, 32, 16, 32, 0, { aoe: { r: 160, atX: 190, atY: 0, life: 0.9, kind: 'pillar', delay: 0.48 }, kbx: 420, kby: -380, shake: 24, hitstop: 16, invuln: true })),
          up: A(HK('Trảm Vực', 'field', 'cast', 0, 28, 20, 28, 0, { aoe: { r: 400, atX: 100, atY: -50, life: 1.6, kind: 'storm', tick: 0.16, dmg: 26 }, shake: 18, invuln: true })),
          down: A(HK('Xé Không Gian', 'aoe', 'slam', 228, 26, 18, 30, 0, { aoe: { r: 290, atX: 0, atY: 0, life: 0.85, kind: 'rift' }, kbx: 560, kby: -300, shake: 22, invuln: true }))
        } }
      }; }
    },
    {
      id: 'thanh_moc', name: 'Thanh Mộc', title: 'hộ linh rừng xanh', arch: 'phap', element: 'moc',
      role: 'Support', weapon: 'staff', cloth: 'cloak', build: 1.0, hp: 1100, speed: 244, jump: 770,
      weight: 1.0, airJumps: 1, airDashes: 1, stats: { atk: 3, spd: 3, def: 3, rng: 5, air: 2 },
      bio: 'Người giữ khu rừng cuối cùng, chiến đấu bằng rễ cây và ký ức của đất. Cô không giết nhanh — cô giữ bạn lại cho đến khi bạn kiệt sức.',
      sig: 'Trói và làm chậm, hồi máu nhỏ để trụ lâu.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Dây Leo', cd: 0, cost: 0, variants: {
            n: A(HK('Quất Dây', 'slash', 'slashH', 36, 8, 8, 16, 112, { kbx: 150 })),
            up: A(HK('Dây Hất', 'slash', 'uppercut', 74, 10, 8, 22, 106, { kby: -540, launcher: true, hitH: 120, yOff: -98 })),
            down: A(HK('Rễ Trói', 'slash', 'slam', 60, 12, 8, 24, 118, { knockdown: true, hitH: 50, yOff: -26, slow: 0.5, slowTime: 1.8, kbx: 160 })),
            fwd: A(HK('Dây Kéo', 'grab', 'thrust', 84, 10, 6, 26, 122, { kbx: 200, kby: -220 }))
          } },
          { id: 'S2', name: 'Rừng Xanh', cd: 4, cost: 14, variants: {
            n: A(HK('Gai Mọc', 'aoe', 'slam', 72, 16, 10, 24, 0, { aoe: { r: 96, atX: 140, atY: 0, life: 0.5, kind: 'spikes' }, kbx: 180, kby: -380, launcher: true, shake: 12 })),
            up: A(HK('Mưa Lá', 'field', 'cast', 0, 14, 8, 24, 0, { aoe: { r: 160, atX: 70, atY: 0, life: 2.4, kind: 'static', tick: 0.38, dmg: 14 } })),
            down: A(HK('Hoa Nở', 'field', 'cast', 0, 14, 8, 22, 0, { aoe: { r: 130, atX: 0, atY: 0, life: 2.0, kind: 'static', tick: 0.5, dmg: 8, healOwner: 6 } })),
            fwd: A(HK('Dây Quấn', 'grab', 'thrust', 76, 10, 6, 26, 116, { kbx: 160, kby: -260, slow: 0.4, slowTime: 1.6 }))
          } },
          { id: 'S3', name: 'Linh Mộc', cd: 8, cost: 20, variants: {
            n: A(HK('Hồi Sinh', 'buff', 'cast', 0, 14, 6, 22, 0, { buff: { shield: 90, atk: 0.14, time: 7 }, heal: 90 })),
            up: A(HK('Vỏ Cây', 'buff', 'guard', 0, 10, 6, 18, 0, { buff: { shield: 130, time: 7 } })),
            down: A(HK('Phấn Hoa', 'aoe', 'cast', 44, 14, 12, 22, 0, { aoe: { r: 170, atX: 0, atY: 0, life: 0.6, kind: 'nova' }, slow: 0.55, slowTime: 2.0, kbx: 80 }))
          } }
        ],
        ult: { id: 'ULT', name: 'Thần Mộc Giáng', cost: 100, cd: 1, variants: {
          n: A(HK('Thần Mộc', 'aoe', 'cast', 232, 32, 16, 32, 0, { aoe: { r: 170, atX: 180, atY: 0, life: 0.9, kind: 'pillar', delay: 0.5 }, kbx: 380, kby: -340, shake: 22, hitstop: 15, invuln: true })),
          up: A(HK('Rừng Thiêng', 'field', 'cast', 0, 30, 20, 30, 0, { aoe: { r: 420, atX: 90, atY: -40, life: 1.7, kind: 'storm', tick: 0.18, dmg: 25 }, shake: 18, invuln: true })),
          down: A(HK('Rễ Địa', 'aoe', 'slam', 210, 28, 18, 32, 0, { aoe: { r: 290, atX: 0, atY: 0, life: 0.9, kind: 'nova' }, kbx: 480, kby: -300, shake: 21, invuln: true }))
        } }
      }; }
    },
    {
      id: 'linh_thu', name: 'Linh Thú', title: 'thợ săn linh thú', arch: 'dao', element: 'moc',
      role: 'Pet', weapon: 'claw', cloth: 'scarf', build: 1.06, hp: 1060, speed: 296, jump: 840,
      weight: 1.02, airJumps: 1, airDashes: 2, stats: { atk: 4, spd: 4, def: 2, rng: 2, air: 4 },
      bio: 'Lớn lên cùng một con linh thú không ai nhìn thấy. Hắn tấn công trước, con thú cắn sau — hoặc ngược lại.',
      sig: 'Linh thú hỗ trợ theo nhịp, dồn áp lực liên tục.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Vuốt Thú', cd: 0, cost: 0, variants: {
            n: A(HK('Vuốt Ba', 'slash', 'slashH', 24, 6, 18, 12, 84, { hits: 3, interval: 6, kbx: 90 })),
            up: A(HK('Vuốt Ngược', 'slash', 'uppercut', 72, 8, 8, 20, 82, { kby: -560, launcher: true, hitH: 118, yOff: -96 })),
            down: A(HK('Cắn Thấp', 'slash', 'slam', 62, 10, 7, 20, 90, { knockdown: true, hitH: 48, yOff: -26, kbx: 200 })),
            fwd: A(HK('Lao Thú', 'dash', 'dash', 68, 6, 10, 16, 94, { moveX: 620, kbx: 260 }))
          } },
          { id: 'S2', name: 'Linh Thú', cd: 3, cost: 12, variants: {
            n: A(HK('Thú Hồn', 'shot', 'shoot', 0, 11, 4, 18, 0, { proj: { speed: 700, r: 18, life: 1.1, dmg: 54, kind: 'ghost', kbx: 160 } })),
            up: A(HK('Thú Vồ', 'aoe', 'dash', 76, 14, 10, 22, 0, { aoe: { r: 110, atX: 120, atY: -60, life: 0.45, kind: 'nova' }, kby: -440, launcher: true, shake: 11 })),
            down: A(HK('Thú Dữ', 'buff', 'cast', 0, 10, 6, 18, 0, { buff: { atk: 0.3, speed: 0.12, time: 5 } })),
            fwd: A(HK('Thú Lướt', 'dash', 'dash', 64, 6, 8, 18, 90, { teleport: 210, invuln: true, kbx: 240 }))
          } },
          { id: 'S3', name: 'Tiếng Gầm', cd: 7, cost: 18, variants: {
            n: A(HK('Gầm Thú', 'buff', 'cast', 0, 10, 6, 18, 0, { buff: { atk: 0.24, speed: 0.16, time: 6 } })),
            up: A(HK('Bộc Phá', 'aoe', 'slam', 80, 16, 10, 24, 0, { aoe: { r: 150, atX: 30, atY: 0, life: 0.5, kind: 'shock' }, kbx: 340, shake: 13 })),
            down: A(HK('Vết Cắn', 'aoe', 'slash', 50, 12, 10, 20, 0, { aoe: { r: 120, atX: 40, atY: 0, life: 0.45, kind: 'nova' }, burn: 0.3, kbx: 120 }))
          } }
        ],
        ult: { id: 'ULT', name: 'Bầy Thú Cuồng Nộ', cost: 100, cd: 1, variants: {
          n: A(HK('Bầy Thú', 'field', 'cast', 0, 26, 18, 28, 0, { aoe: { r: 380, atX: 100, atY: -40, life: 1.5, kind: 'storm', tick: 0.14, dmg: 24 }, shake: 18, invuln: true })),
          up: A(HK('Vồ Tử', 'aoe', 'dash', 230, 26, 14, 30, 0, { aoe: { r: 150, atX: 130, atY: -50, life: 0.7, kind: 'nova' }, kbx: 420, kby: -340, shake: 22, hitstop: 16, invuln: true })),
          down: A(HK('Cắn Xé', 'aoe', 'slam', 206, 24, 16, 30, 0, { aoe: { r: 260, atX: 0, atY: 0, life: 0.8, kind: 'rift' }, kbx: 460, kby: -280, shake: 20, invuln: true }))
        } }
      }; }
    },
    {
      id: 'bach_thiet', name: 'Bạch Thiết', title: 'kiếm sĩ giáp trắng', arch: 'kiem', element: 'kim',
      role: 'Counter', weapon: 'katana', cloth: 'cape', build: 1.06, hp: 1160, speed: 262, jump: 790,
      weight: 1.12, airJumps: 1, airDashes: 1, stats: { atk: 4, spd: 3, def: 5, rng: 3, air: 2 },
      bio: 'Hiệp sĩ của đội cận vệ trắng, sống sót sau khi cả đội ngã xuống. Bộ giáp của anh là lời nhắc rằng phòng thủ cũng là một cách tấn công.',
      sig: 'Parry rộng, phản đòn mạnh, chậm nhưng rất khó phá.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Thiết Kiếm', cd: 0, cost: 0, variants: {
            n: A(HK('Chém Sắt', 'slash', 'slashH', 40, 8, 8, 16, 96, { kbx: 170 })),
            up: A(HK('Hất Sắt', 'slash', 'uppercut', 76, 10, 8, 22, 92, { kby: -540, launcher: true, hitH: 120, yOff: -98 })),
            down: A(HK('Chém Thấp', 'slash', 'slam', 66, 12, 8, 24, 102, { knockdown: true, hitH: 50, yOff: -26, kbx: 220 })),
            fwd: A(HK('Húc Khiên', 'dash', 'punch', 62, 8, 10, 22, 88, { moveX: 460, armor: true, kbx: 320 }))
          } },
          { id: 'S2', name: 'Phản Kim', cd: 4, cost: 14, variants: {
            n: A(HK('Khiên Sắt', 'buff', 'guard', 0, 10, 6, 18, 0, { buff: { shield: 120, time: 6 } })),
            up: A(HK('Phản Đòn', 'buff', 'guard', 0, 6, 18, 18, 0, { buff: { counter: 110, time: 0.75 } })),
            down: A(HK('Chấn Kim', 'aoe', 'slam', 70, 16, 10, 26, 0, { aoe: { r: 160, atX: 0, atY: 0, life: 0.5, kind: 'shock' }, kbx: 360, shake: 13 })),
            fwd: A(HK('Đâm Khiên', 'dash', 'thrust', 74, 8, 10, 20, 104, { moveX: 500, armor: true, kbx: 300 }))
          } },
          { id: 'S3', name: 'Kim Quang', cd: 8, cost: 20, variants: {
            n: A(HK('Kim Quang', 'buff', 'cast', 0, 12, 6, 20, 0, { buff: { atk: 0.2, shield: 60, time: 7 } })),
            up: A(HK('Chùy Kim', 'aoe', 'cast', 84, 18, 10, 26, 0, { aoe: { r: 96, atX: 150, atY: 0, life: 0.5, kind: 'pillar', delay: 0.2 }, kby: -460, launcher: true, shake: 12 })),
            down: A(HK('Đinh Thép', 'field', 'slam', 0, 14, 8, 24, 0, { aoe: { r: 122, atX: 50, atY: 0, life: 2.0, kind: 'static', tick: 0.36, dmg: 16 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Bạch Thiết Phán Quyết', cost: 100, cd: 1, variants: {
          n: A(HK('Phán Quyết', 'aoe', 'cast', 248, 32, 16, 32, 0, { aoe: { r: 165, atX: 180, atY: 0, life: 0.9, kind: 'pillar', delay: 0.5 }, kbx: 400, kby: -360, shake: 23, hitstop: 16, invuln: true })),
          up: A(HK('Kiếm Vệ', 'field', 'cast', 0, 30, 20, 30, 0, { aoe: { r: 380, atX: 90, atY: -40, life: 1.6, kind: 'storm', tick: 0.17, dmg: 26 }, shake: 18, invuln: true })),
          down: A(HK('Sắt Giáng', 'aoe', 'slam', 226, 28, 18, 32, 0, { aoe: { r: 280, atX: 0, atY: 0, life: 0.9, kind: 'nova' }, kbx: 520, kby: -300, shake: 21, invuln: true }))
        } }
      }; }
    },
    {
      id: 'co_giap', name: 'Cơ Giáp', title: 'xạ thủ cơ khí', arch: 'cung', element: 'kim',
      role: 'Ranged', weapon: 'chakram', cloth: 'pad', build: 1.02, hp: 980, speed: 272, jump: 800,
      weight: 1.0, airJumps: 1, airDashes: 1, stats: { atk: 3, spd: 4, def: 2, rng: 5, air: 3 },
      bio: 'Thợ máy của một xưởng đã bị chôn vùi, tự lắp cho mình một bộ giáp bắn được. Cô tính toán mọi quỹ đạo trước khi bóp cò.',
      sig: 'Luân nhận quay về, drone bắn yểm trợ, mạnh ở tầm xa.',
      kit(el) { const A = m => AE(m, el); return {
        skills: [
          { id: 'S1', name: 'Luân Nhận', cd: 0, cost: 0, variants: {
            n: A(HK('Phi Luân', 'shot', 'shoot', 0, 11, 4, 20, 0, { proj: { speed: 840, r: 14, life: 1.0, dmg: 56, kind: 'crescent', kbx: 160 } })),
            up: A(HK('Luân Ngược', 'aoe', 'shoot', 74, 15, 10, 24, 0, { aoe: { r: 108, atX: 40, atY: -90, life: 0.45, kind: 'nova' }, kby: -440, launcher: true, shake: 11 })),
            down: A(HK('Luân Đất', 'aoe', 'slam', 64, 13, 10, 24, 0, { aoe: { r: 140, atX: 120, atY: 0, life: 0.5, kind: 'shock' }, kbx: 260 })),
            fwd: A(HK('Luân Lao', 'dash', 'dash', 60, 8, 10, 20, 84, { moveX: 460, kbx: 240 }))
          } },
          { id: 'S2', name: 'Cơ Giới', cd: 4, cost: 14, variants: {
            n: A(HK('Song Luân', 'shot', 'shoot', 0, 12, 5, 22, 0, { proj: { speed: 780, r: 16, life: 1.2, dmg: 46, kind: 'crescent', kbx: 140 } })),
            up: A(HK('Drone Bắn', 'aoe', 'cast', 78, 18, 10, 26, 0, { aoe: { r: 96, atX: 180, atY: -60, life: 0.5, kind: 'pillar', delay: 0.25 }, kby: -420, launcher: true, shake: 12 })),
            down: A(HK('Mìn Từ', 'field', 'slam', 0, 14, 8, 24, 0, { aoe: { r: 130, atX: 50, atY: 0, life: 2.2, kind: 'static', tick: 0.42, dmg: 18 } })),
            fwd: A(HK('Luân Xoáy', 'dash', 'shoot', 70, 8, 10, 20, 88, { moveX: 480, kbx: 260 }))
          } },
          { id: 'S3', name: 'Nạp Đạn', cd: 7, cost: 18, variants: {
            n: A(HK('Nạp Đạn', 'buff', 'cast', 0, 10, 6, 18, 0, { buff: { atk: 0.28, speed: 0.08, time: 6 } })),
            up: A(HK('Khiên Từ', 'buff', 'guard', 0, 10, 6, 18, 0, { buff: { shield: 100, time: 6 } })),
            down: A(HK('Xung Điện', 'buff', 'cast', 0, 10, 6, 18, 0, { buff: { speed: 0.24, atk: 0.1, time: 5 } }))
          } }
        ],
        ult: { id: 'ULT', name: 'Hỏa Lực Toàn Khai', cost: 100, cd: 1, variants: {
          n: A(HK('Toàn Khai', 'field', 'cast', 0, 28, 20, 28, 0, { aoe: { r: 400, atX: 100, atY: -40, life: 1.6, kind: 'storm', tick: 0.13, dmg: 23 }, shake: 18, invuln: true })),
          up: A(HK('Luân Bão', 'aoe', 'shoot', 228, 28, 14, 30, 0, { aoe: { r: 150, atX: 140, atY: -40, life: 0.7, kind: 'nova' }, kbx: 420, kby: -320, shake: 22, hitstop: 15, invuln: true })),
          down: A(HK('Oanh Kích', 'aoe', 'slam', 210, 26, 16, 30, 0, { aoe: { r: 270, atX: 0, atY: 0, life: 0.85, kind: 'rift' }, kbx: 480, kby: -260, shake: 20, invuln: true }))
        } }
      }; }
    }
  ];

  for (const h of HEROES) {
    const el = ELEMENTS[h.element];
    const kit = h.kit(el);
    CHARS[h.id] = {
      id: h.id, name: h.name, title: h.title, arch: h.arch, element: h.element,
      color: el.color, color2: el.color2, eye: el.eye,
      hp: Math.round(h.hp * (el.hpMul || 1)), speed: h.speed + (el.speed || 0),
      jump: h.jump, weight: h.weight, airJumps: h.airJumps,
      airDashes: h.airDashes + (el.airDashes || 0), build: h.build,
      weapon: h.weapon, cloth: h.cloth, amb: el.amb,
      role: h.role, sig: h.sig, hero: true,
      bio: h.bio, stats: h.stats,
      kbResist: el.kbResist || 0, defMul: el.defMul || 1, pull: el.pull || 0,
      healOnHit: el.healOnHit || 0, parryBonus: el.parryBonus || 0, invulnDash: el.invulnDash || 0,
      skills: kit.skills, ult: kit.ult
    };
    ROSTER.push(h.id);
  }
  // đưa 12 đấu sĩ thiết kế riêng lên đầu danh sách để dễ thấy
  {
    const heroIds = HEROES.map(h => h.id);
    const baseIds = ROSTER.filter(id => heroIds.indexOf(id) < 0);
    ROSTER.length = 0;
    ROSTER.push(...heroIds, ...baseIds);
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
      mods: { basicDmg: 1.12, parry: 0.08, reach: 0.82 }, synergy: { quyen: 0.05 }, badFor: ['cung'] },
    war_hammer: { id: 'war_hammer', name: 'Chiến chùy', icon: '🔨', color: '#d9a05b',
      desc: 'Một nhát nặng, choáng lâu, chậm và hở người.',
      mods: { dmg: 1.22, speed: 0.86, recovery: 1.16, reach: 1.02 }, synergy: { quyen: 0.05, kiem: 0.02 }, badFor: ['cung', 'dao'] },
    chakram: { id: 'chakram', name: 'Song luân', icon: '◎', color: '#8fe3ff',
      desc: 'Luân nhận bay xa, mỗi hit nhẹ hơn.',
      mods: { projSpeed: 1.15, projReach: 1.10, basicDmg: 0.95, reach: 0.96 }, synergy: { cung: 0.05 }, badFor: ['quyen'] },
    chain_blade: { id: 'chain_blade', name: 'Xích kiếm', icon: '⛓', color: '#c0c8d8',
      desc: 'Tầm rất xa, hụt là hở người rất lâu.',
      mods: { reach: 1.25, dmg: 0.98, recovery: 1.12, speed: 0.97 }, synergy: { liem: 0.04, kiem: 0.02 }, badFor: ['quyen'] }
  };

  const ELEM_WEAPON = {
    loi: { twin_blades: 0.03, katana: 0.02 },
    hoa: { greatsword: 0.03, gauntlets: 0.02 },
    bang: { spear: 0.03, staff: 0.02 },
    phong: { twin_blades: 0.03, bow: 0.02 },
    huyet: { scythe: 0.04, greatsword: 0.02 },
    quang: { staff: 0.03, katana: 0.02 },
    tho: { war_hammer: 0.04, gauntlets: 0.02 },
    thuy: { spear: 0.03, chain_blade: 0.02 },
    anh: { twin_blades: 0.04, chakram: 0.02 },
    hukhong: { staff: 0.03, chain_blade: 0.03 },
    moc: { staff: 0.03, scythe: 0.02 },
    kim: { katana: 0.03, chakram: 0.03 }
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
    abyss: { id: 'abyss', name: 'Vực Thẳm', sub: 'Nham thạch · tro tàn', accent: '#ff5a3c', sky: ['#080303', '#170705', '#250c08'], amb: 'ember', width: 1950, desc: 'Bờ vực nham thạch. Từng đợt nhiệt bốc lên từ khe đất.', tags: ['Nhan thạch', 'Tro', 'Nóng'] },
    crystal: { id: 'crystal', name: 'Cung Điện Thủy Tinh', sub: 'Pha lê · ánh mặt nước', accent: '#5fe5d0', sky: ['#02101a', '#062b3c', '#0a4252'], amb: 'star', theme: 'crystal', width: 1900, desc: 'Điện pha lê dưới đáy biển. Ánh sáng mặt nước gợn trên từng cột.', tags: ['Biển', 'Pha lê', 'Lạnh'] },
    bamboo: { id: 'bamboo', name: 'Rừng Trúc Nguyệt', sub: 'Trăng · sương · lá trúc', accent: '#9fe08a', sky: ['#050a10', '#0e1c1c', '#162b26'], amb: 'petal', theme: 'bamboo', width: 1800, desc: 'Rừng trúc dưới trăng khuya. Lá rơi chậm, sương mỏng giữa các thân trúc.', tags: ['Rừng', 'Trăng', 'Yên tĩnh'] },
    icehall: { id: 'icehall', name: 'Thánh Đường Băng', sub: 'Cột băng · kính màu', accent: '#b9e6ff', sky: ['#040b16', '#0b1d33', '#173452'], amb: 'star', theme: 'ice', width: 1850, desc: 'Thánh đường băng, ánh sáng xuyên qua ô kính cao rọi xuống sàn.', tags: ['Băng', 'Thánh đường', 'Xanh'] },
    neon: { id: 'neon', name: 'Thành Phố Neon', sub: 'Mưa · biển hiệu · phản sáng', accent: '#ff5ed0', sky: ['#080514', '#170a2a', '#25113d'], amb: 'rain', theme: 'neon', width: 1950, desc: 'Thành phố nhiều tầng dưới mưa đêm. Biển hiệu hư cấu chạy dài trên cao.', tags: ['Neon', 'Mưa', 'Đô thị'] },
    observatory: { id: 'observatory', name: 'Đài Thiên Văn', sub: 'Bản đồ sao · kính thiên văn', accent: '#ffd77a', sky: ['#050414', '#101034', '#1d1a4d'], amb: 'star', theme: 'observatory', width: 1900, desc: 'Đài quan sát trên đỉnh núi. Vòng thiên thể quay chậm sau lưng đấu sĩ.', tags: ['Vũ trụ', 'Sao', 'Vàng'] },
    ruins: { id: 'ruins', name: 'Phế Tích Thiên Không', sub: 'Đảo bay · mây · cầu gãy', accent: '#ffc27a', sky: ['#101820', '#27374a', '#4a5b6e'], amb: 'petal', theme: 'ruins', width: 2000, desc: 'Đền cổ lơ lửng giữa mây. Những nhịp cầu gãy dẫn vào khoảng không.', tags: ['Đảo bay', 'Mây', 'Đổ nát'] }
  };
  const MAPLIST = ['rooftop', 'shrine', 'forge', 'void', 'storm', 'abyss', 'crystal', 'bamboo', 'icehall', 'neon', 'observatory', 'ruins'];

  // Bục/đường cao có thể đứng được. x = tâm, y = mặt bục (âm = cao), w = chiều rộng.
  const PLATFORMS = {
    rooftop: [{ x: -520, y: -190, w: 300 }, { x: 520, y: -190, w: 300 }, { x: 0, y: -300, w: 240 }],
    shrine: [{ x: -560, y: -175, w: 260 }, { x: 560, y: -175, w: 260 }, { x: 0, y: -285, w: 220 }],
    forge: [{ x: -480, y: -165, w: 280 }, { x: 480, y: -165, w: 280 }, { x: 0, y: -265, w: 240 }],
    void: [{ x: -620, y: -210, w: 250 }, { x: 620, y: -210, w: 250 }, { x: 0, y: -320, w: 220 }],
    storm: [{ x: -500, y: -185, w: 280 }, { x: 500, y: -185, w: 280 }, { x: 0, y: -300, w: 200 }],
    abyss: [{ x: -540, y: -180, w: 260 }, { x: 540, y: -180, w: 260 }, { x: 0, y: -275, w: 230 }],
    crystal: [{ x: -560, y: -200, w: 290 }, { x: 560, y: -200, w: 290 }, { x: 0, y: -315, w: 220 }],
    bamboo: [{ x: -600, y: -170, w: 250 }, { x: 600, y: -170, w: 250 }, { x: 0, y: -280, w: 210 }],
    icehall: [{ x: -500, y: -200, w: 270 }, { x: 500, y: -200, w: 270 }, { x: 0, y: -310, w: 230 }],
    neon: [{ x: -580, y: -185, w: 300 }, { x: 580, y: -185, w: 300 }, { x: 0, y: -295, w: 220 }],
    observatory: [{ x: -540, y: -190, w: 260 }, { x: 540, y: -190, w: 260 }, { x: 0, y: -305, w: 240 }],
    ruins: [{ x: -620, y: -215, w: 250 }, { x: 620, y: -215, w: 250 }, { x: 0, y: -330, w: 200 }]
  };
  for (const id of MAPLIST) {
    MAPS[id].platforms = PLATFORMS[id] || [];
  }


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
