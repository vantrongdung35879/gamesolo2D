/* Hustle Arena — ai.js — bot điều khiển đấu sĩ, không can thiệp luật chơi. */
(function () {
  'use strict';

  const LEVELS = {
    easy: { react: 0.34, aggro: 0.45, block: 0.18, skill: 0.3, jump: 0.1 },
    normal: { react: 0.2, aggro: 0.68, block: 0.38, skill: 0.55, jump: 0.16 },
    hard: { react: 0.11, aggro: 0.86, block: 0.62, skill: 0.82, jump: 0.22 }
  };

  const AI = {
    attach(f, level) {
      f.aiLevel = LEVELS[level] || LEVELS.normal;
      f.aiT = 0;
      f.aiMove = 0;
      f.aiHold = 0;
    },

    // Giữ hướng di chuyển giữa các lần ra quyết định, nếu không bot sẽ chỉ nhích 1 frame.
    update(dt, f, opp) {
      if (!opp || f.dead || opp.dead) { f.cmd.mx = 0; return; }
      const L = f.aiLevel || LEVELS.normal;
      const dx = opp.x - f.x;
      const dist = Math.abs(dx);
      const dir = Math.sign(dx) || 1;
      if (f.aiMove === undefined) f.aiMove = 0;

      f.cmd.mx = f.aiMove;
      f.aiT -= dt;

      if (f.aiHold > 0) {
        f.aiHold -= dt;
        f.cmd.block = true;
        f.cmd.mx = 0;
        return;
      }

      const oppAttacking = opp.move && opp.moveFrame < opp.move.startup + opp.move.active;
      if (oppAttacking && dist < 185 && f.onGround && Math.random() < L.block * dt * 12) {
        f.aiHold = 0.28;
        f.cmd.block = true;
        f.cmd.mx = 0;
        return;
      }
      f.cmd.block = false;

      if (f.aiT > 0) return;
      f.aiT = L.react * (0.7 + Math.random() * 0.7);

      // --- quyết định ---
      f.aiMove = 0;

      if (f.char.element === 'huyet' && f.hp < f.maxHp * 0.45 && f.cds.S3 <= 0 && Math.random() < 0.5) {
        f.cmd.press.s3 = 'n';
        return;
      }
      if (f.energy >= 100 && dist < 320 && Math.random() < 0.6) {
        f.cmd.press.ult = dist < 150 ? (Math.random() < 0.4 ? 'down' : 'n') : 'n';
        return;
      }

      // áp sát
      if (dist > 200) {
        f.aiMove = dir;
        if (dist > 440 && Math.random() < 0.4 && f.dashCd <= 0) f.cmd.press.dash = true;
        if (Math.random() < L.skill * 0.45 && f.cds.S2 <= 0 && f.energy > 25) {
          f.cmd.press.s2 = Math.random() < 0.5 ? 'n' : 'fwd';
        }
        if (opp.y < -90 && Math.random() < 0.35) f.cmd.press.jump = true;
        return;
      }

      // trong tầm
      if (dist < 135) {
        const r = Math.random();
        if (r < L.aggro) {
          if (f.cds.S1 <= 0 && Math.random() < L.skill) {
            const dirs = ['n', 'n', 'up', 'down', 'fwd'];
            f.cmd.press.s1 = dirs[(Math.random() * dirs.length) | 0];
          } else {
            f.cmd.press.attack = Math.random() < 0.35 ? 'fwd' : 'n';
          }
        } else if (r < L.aggro + 0.18) {
          f.aiMove = -dir;
          if (Math.random() < 0.3) f.cmd.press.dash = true;
        } else if (Math.random() < L.jump) {
          f.cmd.press.jump = true;
          f.aiMove = dir;
        }
        return;
      }

      // khoảng giữa
      f.aiMove = Math.random() < 0.7 ? dir : 0;
      if (Math.random() < L.skill && f.cds.S1 <= 0) f.cmd.press.s1 = 'fwd';
      else if (Math.random() < 0.3 && f.cds.S2 <= 0 && f.energy > 30) f.cmd.press.s2 = 'n';
      else if (Math.random() < 0.25) f.cmd.press.attack = 'fwd';
      if (Math.random() < 0.1) f.cmd.press.jump = true;
    }
  };

  window.HA = window.HA || {};
  window.HA.AI = AI;
})();
