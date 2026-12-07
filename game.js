/* Hustle Arena — game.js — vòng lặp trận đấu, camera, HUD, va chạm, render đấu trường. */
(function () {
  'use strict';
  const FX = () => window.HA.FX;
  const STEP = 1 / 60;

  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  const Match = {
    init(opts) {
      this.opts = opts;
      this.canvas = opts.canvas;
      this.ctx = this.canvas.getContext('2d');
      this.map = window.HA.MAPS[opts.map] || window.HA.MAPS.rooftop;
      this.mode = opts.mode || 'bot';
      this.onEnd = opts.onEnd || function () {};
      this.onHud = opts.onHud || function () {};
      this.difficulty = opts.difficulty || 'normal';
      this.bestOf = opts.bestOf || 3;
      this.wins = [0, 0];
      this.round = 1;
      this.lastWinner = -1;
      this.evId = 0;

      const p1 = new window.HA.Fighter(opts.p1, 0, false);
      const p2 = new window.HA.Fighter(opts.p2, 1, this.mode === 'bot');
      if (window.HA.applyWeapon) {
        window.HA.applyWeapon(p1, opts.p1Weapon || 'none');
        window.HA.applyWeapon(p2, opts.p2Weapon || 'none');
      }
      p1._opp = p2; p2._opp = p1;
      p1.name = 'P1'; p2.name = this.mode === 'local' ? 'P2' : 'CPU';
      this.fighters = [p1, p2];
      if (this.mode === 'bot') window.HA.AI.attach(p2, this.difficulty);
      if (this.mode === 'demo') {
        this.demoT = 1.4;
        this.demoQueue = this.buildDemoQueue(p1.char);
        p2.maxHp = 999999; p2.hp = 999999;
      }

      this.projs = [];
      this.fields = [];
      this.time = 99;
      this.phase = 'intro';
      this.phaseT = 0;
      this.onHud({ type: 'round', round: 1, wins: [0, 0], bestOf: this.bestOf });
      this.hitstop = 0;
      this.slow = 1;
      this.slowTimer = 0;
      this.paused = false;
      this.showBoxes = false;
      this.infinite = this.mode === 'training';
      this.infiniteCd = false;
      this.dummyGuard = false;
      this.pending = [];
      this.keys = {};
      this.stick = { x: 0, y: 0, active: false };
      this.held = { block: false };
      this.lastDir = { p1: 'n', p2: 'n' };
      this.acc = 0;
      this.lastTs = 0;
      this.running = true;
      this.cam = { x: 0, y: -160, zoom: 1, shakeX: 0, shakeY: 0 };
      this.W = 0; this.H = 0; this.dpr = 1;
      this.stats = { start: performance.now(), maxCombo: [0, 0] };

      FX().reset(opts.seed || 20261204);
      this.resize();
      this.bindInput();
      this.session = (this.session || 0) + 1;
      const session = this.session;
      const tick = (ts) => {
        if (!this.running || this.session !== session) return;
        this.loop(ts);
        if (this.running && this.session === session) this.rafId = requestAnimationFrame(tick);
      };
      this._tick = tick;
      this.rafId = requestAnimationFrame(tick);
      window.HA.Audio && window.HA.Audio.init();
      return this;
    },

    resize() {
      const c = this.canvas;
      const r = c.getBoundingClientRect();
      // đo thực tế: DPR 2 ở 1366×768 cho ~14fps trong headless; giới hạn 1.5
      this.dpr = Math.min(1.5, window.devicePixelRatio || 1);
      this.W = Math.max(320, r.width);
      this.H = Math.max(320, r.height);
      c.width = Math.round(this.W * this.dpr);
      c.height = Math.round(this.H * this.dpr);
      this.aspect = this.W / this.H;
      this.baseView = this.aspect > 1.25 ? 860 : this.aspect > 0.85 ? 560 : 410;
      this.floorRatio = this.aspect > 1.25 ? 0.69 : this.aspect > 0.85 ? 0.64 : 0.57;
    },

    // ---------- input ----------
    bindInput() {
      this._kd = (e) => {
        const k = e.key.toLowerCase();
        if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
        if (this.keys[k]) return;
        this.keys[k] = true;
        if (k === 'escape') { this.paused = !this.paused; return; }
        if (k === 'r' && this.mode === 'training') { this.resetPositions(); return; }
        if (k === 'h' && this.mode === 'training') { this.showBoxes = !this.showBoxes; return; }
        const dir1 = this.dirFromKeys(0);
        const map1 = { j: 'attack', k: 's1', l: 's2', i: 's3', u: 'ult', o: 'combo', g: 'throw', ' ': 'jump', shift: 'dash' };
        if (map1[k]) this.pending.push({ who: 0, action: map1[k], dir: dir1 });
        const dir2 = this.dirFromKeys(1);
        const map2 = { '1': 'attack', '2': 's1', '3': 's2', '4': 's3', '5': 'ult', '0': 'dash' };
        if (map2[k] && this.mode === 'local') this.pending.push({ who: 1, action: map2[k], dir: dir2 });
        if (k === 'arrowup' && this.mode === 'local') this.pending.push({ who: 1, action: 'jump', dir: dir2 });
      };
      this._ku = (e) => { this.keys[e.key.toLowerCase()] = false; };
      this._blur = () => { this.keys = {}; this.stick.x = 0; this.stick.y = 0; this.held.block = false; };
      window.addEventListener('keydown', this._kd);
      window.addEventListener('keyup', this._ku);
      window.addEventListener('blur', this._blur);
      this._resize = () => this.resize();
      window.addEventListener('resize', this._resize);
    },

    dirFromKeys(who) {
      if (who === 0) {
        if (this.keys['w']) return 'up';
        if (this.keys['s']) return 'down';
        if (this.keys['d']) return 'fwd';
        if (this.keys['a']) return 'back';
      } else {
        if (this.keys['arrowup']) return 'up';
        if (this.keys['arrowdown']) return 'down';
        if (this.keys['arrowright']) return 'fwd';
        if (this.keys['arrowleft']) return 'back';
      }
      return 'n';
    },

    // gọi từ UI (nút cảm ứng)
    press(who, action, dir) {
      this.pending.push({ who, action, dir: dir || this.dirFromStick(who) });
      if (['s1', 's2', 's3', 'ult', 'combo'].indexOf(action) >= 0 && this.fighters && this.fighters[who]) {
        const f = this.fighters[who];
        FX().ring(f.x, f.y - 70, 8, 48, f.char.color, 0.2, 2);
      }
    },
    dirFromStick(who) {
      if (who === 0 && this.stick.active) {
        if (this.stick.y < -0.4) return 'up';
        if (this.stick.y > 0.4) return 'down';
        if (this.stick.x > 0.4) return 'fwd';
        if (this.stick.x < -0.4) return 'back';
        return 'n';
      }
      return this.dirFromKeys(who);
    },

    resetPositions() {
      this.fighters[0].reset(-180, 1);
      this.fighters[1].reset(180, -1);
      this.projs.length = 0; this.fields.length = 0;
      this.time = 99;
      FX().reset(20261204);
    },

    // ---------- loop ----------
    loop(ts) {
      if (!this.running) return;
      if (!this.lastTs) this.lastTs = ts;
      let dt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      if (dt > 0.1) dt = 0.1;
      if (!this.paused) {
        const scale = this.slow;
        this.acc += dt * scale;
        let guard = 0;
        while (this.acc >= STEP && guard++ < 5) {
          this.step(STEP);
          this.acc -= STEP;
        }
      }
      this.render();
    },

    step(dt) {
      this.phaseT += dt;
      if (this.slowTimer > 0) {
        this.slowTimer -= dt;
        if (this.slowTimer <= 0) this.slow = 1;
      }
      if (this.hitstop > 0) {
        this.hitstop -= dt;
        // giữ hiệu ứng gần như đóng băng để cú đánh "đọng" lại
        FX().update(dt * 0.18);
        return;
      }
      FX().update(dt);
      if (window.HA.PFX) window.HA.PFX.update(dt);

      if (this.phase === 'intro') {
        if (this.phaseT > 2.7) { this.phase = 'fight'; this.phaseT = 0; this.onHud({ type: 'announce', text: 'FIGHT!' }); }
        this.updateCamera(dt);
        return;
      }
      if (this.phase === 'ko') {
        this.slow = this.phaseT < 0.6 ? 0.4 : 1;
        for (const f of this.fighters) f.update(dt, this.map);
        this.updateProjs(dt); this.updateFields(dt);
        this.updateCamera(dt);
        if (this.phaseT > 1.7) {
          const target = Math.ceil(this.bestOf / 2);
          if (this.mode === 'training') {
            this.resetRound();
            this.phase = 'fight';
            this.phaseT = 0;
            this.onHud({ type: 'announce', text: 'RESET' });
            return;
          }
          if (this.wins[0] >= target || this.wins[1] >= target || this.mode === 'demo') {
            this.phase = 'end';
            this.onEnd({
              winner: this.wins[0] >= target ? 0 : this.wins[1] >= target ? 1 : this.lastWinner,
              wins: this.wins.slice(),
              round: this.round,
              bestOf: this.bestOf,
              stats: this.fighters.map(f => ({ hp: Math.max(0, Math.round(f.hp)), maxHp: f.maxHp, dmg: Math.round(f.dmgDealt), combo: f.maxCombo })),
              time: Math.round(99 - this.time)
            });
          } else {
            this.round++;
            this.resetRound();
            this.phase = 'intro';
            this.phaseT = 0;
            this.onHud({ type: 'round', round: this.round, wins: this.wins.slice(), bestOf: this.bestOf });
            this.onHud({ type: 'announce', text: 'ROUND ' + this.round });
          }
        }
        return;
      }
      if (this.phase === 'end') { this.updateCamera(dt); return; }

      // fight
      this.time -= dt;
      if (this.time <= 0) {
        if (this.mode === 'demo' || this.mode === 'training') { this.time = 99; }
        else {
          this.time = 0;
          const a = this.fighters[0], b = this.fighters[1];
          const loser = a.hp >= b.hp ? 1 : 0;
          this.fighters[loser].die();
          this.finishKO();
        }
      }

      // chế độ demo: bot tự diễn toàn bộ chiêu
      if (this.mode === 'demo') {
        this.demoT -= dt;
        const d1 = this.fighters[0], d2 = this.fighters[1];
        if (this.demoT <= 0 && !d1.move && !d1.dead) {
          if (!this.demoQueue.length) this.demoQueue = this.buildDemoQueue(d1.char);
          const next = this.demoQueue.shift();
          d1.x = -150; d1.y = 0; d1.vx = 0; d1.vy = 0; d1.onGround = true; d1.facing = 1; d1.state = 'idle';
          d1.energy = 100; d1.cds = { S1: 0, S2: 0, S3: 0, ULT: 0 };
          d1.status = { burn: 0, burnDps: 0, burnSrc: null, slow: 0, slowK: 0 };
          d2.x = 150; d2.facing = -1; d2.state = 'idle'; d2.move = null; d2.hitstun = 0; d2.blocking = false;
          this.pending.push({ who: 0, action: next[0], dir: next[1] });
          this.onHud({ type: 'demo', name: this.demoMoveName(d1.char, next[0], next[1]) });
          this.demoT = 1.35;
        }
      }

      // input -> cmd
      for (let i = 0; i < 2; i++) {
        const f = this.fighters[i];
        f.cmd = { mx: 0, my: 0, block: false, press: {} };
        if (i === 1 && this.mode === 'bot') {
          window.HA.AI.update(dt, f, this.fighters[0]);
        } else if (i === 1 && this.mode === 'training') {
          f.cmd.mx = 0;
        } else {
          if (i === 0) {
            f.cmd.mx = (this.keys['d'] ? 1 : 0) - (this.keys['a'] ? 1 : 0);
            f.cmd.my = (this.keys['s'] ? 1 : 0) - (this.keys['w'] ? 1 : 0);
            if (this.stick.active) { f.cmd.mx = this.stick.x; f.cmd.my = this.stick.y; }
            f.cmd.block = this.held.block || !!this.keys['s'];
          } else {
            f.cmd.mx = (this.keys['arrowright'] ? 1 : 0) - (this.keys['arrowleft'] ? 1 : 0);
            f.cmd.my = (this.keys['arrowdown'] ? 1 : 0) - (this.keys['arrowup'] ? 1 : 0);
            f.cmd.block = !!this.keys['arrowdown'];
          }
        }
        // lấy lệnh đã xếp hàng
        for (let k = this.pending.length - 1; k >= 0; k--) {
          const it = this.pending[k];
          if (it.who !== i) continue;
          this.pending.splice(k, 1);
          const p = f.cmd.press;
          if (it.action === 'attack') { p.attack = true; p.attackDir = it.dir; }
          else if (it.action === 's1') { p.s1 = true; p.s1Dir = it.dir; }
          else if (it.action === 's2') { p.s2 = true; p.s2Dir = it.dir; }
          else if (it.action === 's3') { p.s3 = true; p.s3Dir = it.dir; }
          else if (it.action === 'ult') { p.ult = true; p.ultDir = it.dir; }
          else if (it.action === 'combo') { p.combo = true; }
          else if (it.action === 'throw') { p.throw = true; }
          else if (it.action === 'jump') { p.jump = true; }
          else if (it.action === 'dash') { p.dash = true; }
        }
      }

      if (this.infinite) {
        for (const f of this.fighters) {
          f.energy = 100;
          if (this.infiniteCd) f.cds = { S1: 0, S2: 0, S3: 0, ULT: 0, COMBO: 0 };
        }
        if (this.dummyGuard) {
          const d = this.fighters[1];
          d.cmd.block = true;
          if (d.state !== 'hitstun' && d.state !== 'knockdown') d.blocking = true;
        }
      }

      // simulate
      for (const f of this.fighters) f.update(dt, this.map);
      this.activateMoves();
      this.resolveHits();
      this.updateProjs(dt);
      this.updateFields(dt);
      this.separate();
      this.updateCamera(dt);

      if (this.fighters.some(f => f.dead)) this.finishKO();
      this.hudT = (this.hudT || 0) + dt;
      if (this.hudT >= 1 / 20) { this.hudT = 0; this.syncHud(); }
    },

    finishKO() {
      if (this.phase === 'ko' || this.phase === 'end') return;
      this.phase = 'ko';
      this.phaseT = 0;
      const a = this.fighters[0], b = this.fighters[1];
      let w;
      if (a.dead && b.dead) w = a.hp >= b.hp ? 0 : 1;
      else if (a.dead) w = 1;
      else if (b.dead) w = 0;
      else w = a.hp >= b.hp ? 0 : 1;
      this.lastWinner = w;
      if (this.mode !== 'training' && this.mode !== 'demo') this.wins[w]++;
      this.onHud({ type: 'round', round: this.round, wins: this.wins.slice(), bestOf: this.bestOf, ko: true, winner: w });
      this.slow = 0.4;
      this.hitstop = 0.12;
      FX().flash(0.5, '#ffffff');
      FX().shake(18);
      window.HA.Audio && window.HA.Audio.sfx('ko');
      window.HA.VFX.emit({ eventId: ++this.evId, type: 'ko', x: this.fighters[0].x, y: this.fighters[0].y - 60, seed: this.evId * 31 });
      this.onHud({ type: 'announce', text: 'K.O.' });
    },

    // ---------- hitbox ----------
    hitbox(f, m) {
      const w = m.reach, h = m.hitH;
      const cx = f.x + f.facing * (m.reach * 0.5 + 10);
      const cy = f.y + (m.yOff || -70);
      return { x: cx - w / 2, y: cy - h / 2, w, h };
    },

    activateMoves() {
      for (const f of this.fighters) {
        const m = f.move;
        if (!m || f._actFor === m) continue;
        if (f.moveFrame >= m.startup) {
          f._actFor = m;
          this.activate(f, m);
        }
      }
    },

    activate(f, m) {
      const col = m.color || f.char.color;
      window.HA.VFX.emit({
        eventId: ++this.evId, type: f.moveKind === 'ult' ? 'cast' : 'release',
        x: f.x + f.facing * 38, y: f.y - 70, facing: f.facing, color: col,
        element: f.char.element, weapon: f.weaponId, moveId: m.name,
        ultimate: f.moveKind === 'ult', melee: ['slash','punch','kick','dash','grab','reap'].indexOf(m.type) >= 0,
        angle: (f.facing > 0 ? 0 : Math.PI) + (m.pose === 'uppercut' ? -1.15 : m.pose === 'slam' ? 1.05 : 0.12),
        reach: m.reach * 0.6, heavy: (m.dmg || 0) >= 60,
        seed: (this.evId * 104729) >>> 0
      });
      // vệt chém hình lưỡi liềm theo hướng nhân vật
      const melee = ['slash', 'punch', 'kick', 'dash', 'grab', 'reap'].indexOf(m.type) >= 0;
      if (melee) {
        const base = f.facing > 0 ? 0 : Math.PI;
        const tilt = (m.pose === 'slashV' || m.pose === 'slam') ? 1.05
          : m.pose === 'uppercut' ? -1.15
            : m.pose === 'kick' ? -0.45 : 0.12;
        const ang = base + (f.facing > 0 ? tilt : -tilt);
      }
      if (m.proj) {
        const p = m.proj;
        const n = p.count || 1;
        for (let i = 0; i < n; i++) {
          const spread = (i - (n - 1) / 2) * (p.spread || 0.12);
          const vy = p.ground ? 0 : Math.sin(spread) * p.speed * 0.5;
          this.projs.push({
            x: f.x + f.facing * 46, y: f.y + (p.yOff || -66) + (p.ground ? 20 : 0),
            vx: f.facing * p.speed * Math.cos(spread), vy,
            r: p.r || 14, life: p.life || 1.2, maxLife: p.life || 1.2,
            dmg: p.dmg || 40, kind: p.kind || 'bolt', color: p.color || col,
            owner: f, mv: m, pierce: !!p.pierce, hits: new Set(),
            delay: (p.interval ? i * p.interval / 60 : 0), ground: !!p.ground,
            angle: 0, spin: 0, kbx: p.kbx || m.kbx, kby: p.kby || m.kby,
            lifesteal: p.lifesteal || m.lifesteal
          });
        }
        window.HA.Audio && window.HA.Audio.sfx('projectile');
      }
      if (m.aoe) {
        const a = m.aoe;
        this.fields.push({
          x: f.x + f.facing * (a.atX || 0), y: f.y + (a.atY || 0),
          r: a.r || 100, life: a.life || 0.5, max: a.life || 0.5,
          kind: a.kind || 'nova', color: a.color || col, owner: f, mv: m,
          t: 0, delay: a.delay || 0, tick: a.tick || 0, tickT: 0,
          dmg: a.dmg || m.dmg, healOwner: a.healOwner || 0, done: false,
          seed: Math.random() * 1000
        });
      }
      if (m.buff) {
        const b = m.buff;
        f.buffs.atk = b.atk || 0;
        f.buffs.shield = b.shield || 0;
        f.buffs.speed = b.speed || 0;
        f.buffs.dodge = b.dodge || 0;
        f.buffs.counter = b.counter || 0;
        f.buffs.time = b.time || 3;
        FX().burst(f.x, f.y - 60, f.char.color, 1.1, 20);
        FX().ring(f.x, f.y - 60, 10, 70, f.char.color, 0.4, 4);
      }
      if (m.type === 'buff' && m.buff && m.buff.counter) {
        f.buffs.counter = m.buff.counter;
      }
    },

    resolveHits() {
      for (const f of this.fighters) {
        const m = f.move;
        if (!m || f.dead) continue;
        if (m.type === 'shot' || m.type === 'aoe' || m.type === 'field' || m.type === 'buff') continue;
        const s = m.startup, a = m.active;
        if (f.moveFrame < s || f.moveFrame > s + a) continue;
        const hb = this.hitbox(f, m);
        for (const t of this.fighters) {
          if (t === f || t.dead || t.side === f.side) continue;
          if (m.type === 'grab' && t.y < -30) continue;
          const hurt = t.hurtbox();
          if (!aabb(hb, hurt)) continue;
          let idx = 0;
          if (m.hits > 1) idx = Math.floor((f.moveFrame - s) / Math.max(2, m.interval || 8));
          if (idx >= (m.hits || 1)) continue;
          const key = t.id + ':' + idx;
          if (f.hitTargets.has(key)) continue;
          f.hitTargets.add(key);
          this.applyHit(f, t, m, { x: hb.x + hb.w * 0.5, y: hb.y + hb.h * 0.45 });
        }
      }
    },

    applyHit(attacker, target, m, contact) {
      const res = target.takeHit(m, attacker, contact);
      const col = m.color || attacker.char.color;
      if (res.type === 'hit') {
        attacker.hitConfirmed = true;
        if (attacker.moveKind === 'string') {
          attacker.stringHit = true;
          var comboStep = attacker.stringIndex || 1;
        }
        const sev = attacker.moveKind === 'ult' ? 'ultimate'
          : (m.dmg || 0) >= 60 ? 'heavy' : (m.dmg || 0) >= 30 ? 'medium' : 'light';
        window.HA.VFX.emit({
          eventId: ++this.evId, type: 'hit', confirmed: true, severity: sev,
          x: contact.x, y: contact.y, facing: attacker.facing, color: col,
          element: attacker.char.element, weapon: attacker.weaponId,
          moveId: m.name, dmg: Math.round(res.dmg || m.dmg || 0),
          finisher: attacker.moveKind === 'ult' || attacker.moveKind === 'combo',
          comboStep: attacker.moveKind === 'string' ? comboStep : 0,
          seed: (this.evId * 2654435761 + Math.round(contact.x * 7)) >>> 0,
          targetY: target.y - 66, launch: !!m.launcher, shake: m.shake || 6
        });
        if (attacker.combo > 1) FX().text(attacker.x, attacker.y - 150, attacker.combo + ' HIT', col, 20, -60);
        this.hitstop = Math.min(0.14, 0.03 + (m.dmg || 20) * 0.0011 + (m.hitstop || 0) / 60);
        if (attacker.moveKind === 'combo') {
          FX().ghost(attacker.snapshot());
          if (attacker.combo >= 4) {
            this.slow = 0.5;
            setTimeout(() => { if (this.running) this.slow = 1; }, 170);
            FX().text(attacker.x, attacker.y - 180, attacker.combo + ' HIT!', '#ffd75e', 26, -60);
          }
        }
        window.HA.Audio && window.HA.Audio.sfx(m.dmg > 55 ? 'heavy' : 'light');
        window.HA.Audio && window.HA.Audio.sfx('elem_' + attacker.char.element);
        if (m.type === 'grab') {
          target.vx = attacker.facing * 520; target.vy = -420;
        }
      } else if (res.type === 'block') {
        this.hitstop = 0.03;
        window.HA.VFX.emit({ eventId: ++this.evId, type: 'block', x: contact.x, y: contact.y,
          facing: attacker.facing, color: col, seed: this.evId * 7919 });
      } else if (res.type === 'parry') {
        this.hitstop = 0.12;
        this.slow = 0.45;
        this.slowTimer = Math.max(this.slowTimer, 0.22);
        attacker.hitstun = 0.42;
        attacker.move = null;
        attacker.state = 'hitstun';
        attacker.vx = -attacker.facing * 320;
        attacker.vy = -160;
        attacker.hitConfirmed = false;
        window.HA.VFX.emit({ eventId: this.evId, type: 'parry', x: contact.x, y: contact.y,
          facing: attacker.facing, color: col, seed: this.evId * 7919 });
      } else if (res.type === 'miss') {
        FX().text(target.x, target.y - 140, 'NÉ', '#9fe8ff', 18);
      }
      if (this.mode === 'training') {
        for (const f of this.fighters) f.energy = 100;
      }
    },

    updateProjs(dt) {
      for (let i = this.projs.length - 1; i >= 0; i--) {
        const p = this.projs[i];
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.life -= dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.ground) { p.y = 0 - 18; }
        p.angle = Math.atan2(p.vy, p.vx);
        if (p.kind === 'crescent' || p.kind === 'shard') p.spin += dt * 12;

        if (p.life <= 0) {
          FX().burst(p.x, p.y, p.color, 0.5, 8);
          this.projs.splice(i, 1); continue;
        }
        let removed = false;
        for (const t of this.fighters) {
          if (t === p.owner || t.dead || p.hits.has(t.id)) continue;
          const hurt = t.hurtbox();
          if (p.x > hurt.x - p.r && p.x < hurt.x + hurt.w + p.r &&
              p.y > hurt.y - p.r && p.y < hurt.y + hurt.h + p.r) {
            p.hits.add(t.id);
            const mv = Object.assign({}, p.mv, { dmg: p.dmg, kbx: p.kbx, kby: p.kby, lifesteal: p.lifesteal });
            this.applyHit(p.owner, t, mv, { x: p.x, y: p.y });
            if (!p.pierce) { removed = true; break; }
          }
        }
        if (removed) { this.projs.splice(i, 1); continue; }
        if (Math.abs(p.x) > this.map.width / 2 + 200) { this.projs.splice(i, 1); continue; }
        if (p.kind !== 'wave' && p.kind !== 'arrow') {
          FX().trail(p.x, p.y, p.color, p.kind === 'crescent' ? 8 : 5);
        }
      }
    },

    updateFields(dt) {
      for (let i = this.fields.length - 1; i >= 0; i--) {
        const f = this.fields[i];
        f.t += dt; f.life -= dt;
        if (f.life <= 0) { this.fields.splice(i, 1); continue; }
        if (f.t < f.delay) continue;
        const dmgTargets = () => {
          for (const t of this.fighters) {
            if (t === f.owner || t.dead) continue;
            const dx = t.x - f.x, dy = (t.y - 55) - (f.y - 40);
            if (Math.hypot(dx, dy * 0.8) < f.r + 26) {
              const mv = Object.assign({}, f.mv, { dmg: f.dmg, hitstun: f.mv.hitstun || 16 });
              this.applyHit(f.owner, t, mv, { x: t.x, y: t.y - 60 });
            }
          }
          if (f.healOwner && f.owner) f.owner.hp = Math.min(f.owner.maxHp, f.owner.hp + f.healOwner);
        };
        if (f.tick > 0) {
          f.tickT -= dt;
          if (f.tickT <= 0) { f.tickT = f.tick; dmgTargets(); }
        } else if (!f.done) {
          f.done = true;
          dmgTargets();
        }
        if (f.kind === 'storm' || f.kind === 'meteors' || f.kind === 'arrowstorm' || f.kind === 'bloodstorm') {
          if (Math.random() < dt * 30) {
            const rx = f.x + (Math.random() - 0.5) * f.r * 1.6;
            FX().bolt(rx + 60, -700, rx, 0, f.color, 0.14, 3);
            FX().burst(rx, 0, f.color, 0.7, 6);
          }
        }
      }
    },

    separate() {
      const [a, b] = this.fighters;
      if (a.dead || b.dead) return;
      const dx = b.x - a.x;
      const min = 46;
      if (Math.abs(dx) < min) {
        const push = (min - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
        a.x -= push; b.x += push;
      }
    },

    updateCamera(dt) {
      const [a, b] = this.fighters;
      const midX = (a.x + b.x) / 2;
      const dist = Math.abs(a.x - b.x);
      const zoom = Math.max(0.62, Math.min(1, 1.12 - dist / 2400));
      this.cam.zoom += (zoom - this.cam.zoom) * Math.min(1, dt * 3.4);
      this.cam.x += (midX - this.cam.x) * Math.min(1, dt * 5);
      const high = Math.min(0, a.y, b.y);
      const base = this.H * (0.5 - this.floorRatio) / this.scaleNow();
      const targetY = base + high * 0.55;
      this.cam.y += (targetY - this.cam.y) * Math.min(1, dt * 4);
      const halfW = (this.W / this.scaleNow()) / 2;
      const limit = this.map.width / 2 - halfW * 0.2;
      this.cam.x = Math.max(-limit, Math.min(limit, this.cam.x));
    },

    scaleNow() {
      return (this.W * this.cam.zoom) / this.baseView;
    },

    // ---------- HUD ----------
    syncHud() {
      const [a, b] = this.fighters;
      const p = [];
      for (let i = 0; i < 2; i++) {
        const f = this.fighters[i];
        p.push({
          hp: Math.max(0, f.hp / f.maxHp),
          en: f.energy / 100,
          combo: f.combo > 1 ? f.combo : 0,
          stringStep: f.stringT > 0 ? Math.min(6, f.stringIndex) : 0,
          chain: f.chainCount,
          cds: {
            s1: f.cds.S1, s2: f.cds.S2, s3: f.cds.S3, ult: f.cds.ULT, combo: f.cds.COMBO,
            cost: [f.char.skills[0].cost, f.char.skills[1].cost, f.char.skills[2].cost, f.char.ult.cost],
            max: [1, f.char.skills[1].cd, f.char.skills[2].cd, 1],
            ready: f.energy >= f.char.ult.cost
          },
          labels: this.variantLabels(f)
        });
      }
      const payload = {
        type: 'tick', timer: Math.ceil(this.time), p,
        round: this.round, wins: this.wins.slice(), bestOf: this.bestOf
      };
      if (this.mode === 'training') {
        const f = this.fighters[0];
        const m = f.move;
        payload.training = {
          move: m ? m.name : '—',
          type: m ? (m.type || 'melee') : '',
          frame: Math.round(f.moveFrame),
          startup: m ? m.startup : 0,
          active: m ? m.active : 0,
          recovery: m ? m.recovery : 0,
          phase: !m ? '—'
            : f.moveFrame < m.startup ? 'STARTUP'
              : f.moveFrame <= m.startup + m.active ? 'ACTIVE' : 'RECOVERY',
          dmg: m ? Math.round(m.dmg || 0) : 0,
          reach: m ? m.reach : 0,
          hitstun: m ? m.hitstun : 0,
          blockstun: m ? Math.round((m.hitstun || 14) * 0.5) : 0,
          hitstop: m ? Math.round(m.hitstop || 0) : 0,
          cost: m ? (m.cost || 0) : 0,
          cd: m ? Math.round((m.cd || 0) * 10) / 10 : 0,
          history: (f.hist || []).slice(-12).map(h =>
            (h.mx < -0.3 ? '←' : h.mx > 0.3 ? '→' : '') + (h.my < -0.3 ? '↑' : h.my > 0.3 ? '↓' : '')).filter(Boolean).join('')
        };
      }
      this.onHud(payload);
    },

    variantLabels(f) {
      const dir = f === this.fighters[0]
        ? (this.stick.active ? this.dirFromStick(0) : this.dirFromKeys(0))
        : (this.mode === 'local' ? this.dirFromKeys(1) : 'n');
      const out = [];
      for (let i = 0; i < 3; i++) {
        const s = f.char.skills[i];
        const m = s.variants[dir] || s.variants.n;
        out.push({ name: m.name, dir, icon: window.HA.DIRS.find(d => d.k === dir) ? window.HA.DIRS.find(d => d.k === dir).icon : '·' });
      }
      const u = f.char.ult.variants[dir] || f.char.ult.variants.n;
      out.push({ name: u.name, dir, icon: '' });
      return out;
    },

    // ---------- render ----------
    render() {
      const ctx = this.ctx, W = this.W, H = this.H;
      if (!W) return;
      const s = this.scaleNow();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      this.drawSky(ctx, W, H);
      const shake = FX().shakeAmp;
      const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;

      ctx.save();
      ctx.translate(W / 2 + sx, H / 2 + sy);
      ctx.scale(s, s);
      ctx.translate(-this.cam.x, -this.cam.y);

      this.drawFar(ctx);
      FX().drawAmbient(ctx);
      this.drawFloor(ctx);
      this.drawPlatforms(ctx);
      this.drawReflection(ctx);
      FX().drawBack(ctx);
      this.drawFields(ctx);
      this.drawShadows(ctx);
      for (const g of FX().ghosts) window.HA.drawGhost(ctx, g);
      if (window.HA.PFX) window.HA.PFX.draw(ctx, 'back');
      for (const f of this.fighters) f.draw(ctx, 1);
      if (window.HA.PFX) window.HA.PFX.draw(ctx, 'front');
      this.drawProjs(ctx);
      FX().drawFront(ctx);
      this.drawFore(ctx);
      if (this.showBoxes) this.drawBoxes(ctx);
      ctx.restore();

      // overlay toàn màn hình
      if (FX().flashA > 0.001) {
        ctx.save();
        ctx.globalAlpha = FX().flashA;
        ctx.fillStyle = FX().flashColor;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      this.drawVignette(ctx, W, H);
      this.drawOffscreen(ctx, W, H, s);
      if (this.paused) {
        ctx.save();
        ctx.fillStyle = 'rgba(3,5,10,.72)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#e8f4ff'; ctx.textAlign = 'center';
        ctx.font = '900 42px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('TẠM DỪNG', W / 2, H / 2 - 10);
        ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(200,225,255,.7)';
        ctx.fillText('Esc để tiếp tục', W / 2, H / 2 + 30);
        ctx.restore();
      }
    },

    drawSky(ctx, W, H) {
      const m = this.map;
      if (!this._skyGrad || this._skyKey !== m.id + ':' + W + ':' + H) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, m.sky[0]);
        g.addColorStop(0.55, m.sky[1]);
        g.addColorStop(1, m.sky[2]);
        this._skyGrad = g; this._skyKey = m.id + ':' + W + ':' + H;
      }
      ctx.fillStyle = this._skyGrad;
      ctx.fillRect(0, 0, W, H);
      if (!this._stars) {
        this._stars = [];
        let sd = 99;
        const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
        const nStars = this.W < 600 ? 55 : 110;
        for (let i = 0; i < nStars; i++) this._stars.push({ x: rnd(), y: rnd() * 0.78, s: rnd() * 1.5 + 0.3, p: rnd() * 6.28 });
      }
      const t = FX().t;
      ctx.save();
      for (const st of this._stars) {
        ctx.globalAlpha = 0.18 + 0.4 * Math.abs(Math.sin(t * 0.7 + st.p));
        ctx.fillStyle = '#cfe6ff';
        ctx.fillRect(st.x * W, st.y * H, st.s, st.s);
      }
      ctx.restore();
    },

    drawFar(ctx) {
      const m = this.map, t = FX().t;
      const par = 0.25;
      ctx.save();
      ctx.translate(this.cam.x * (1 - par), 0);
      if (m.theme) { this.drawThemedFar(ctx, m, t); ctx.restore(); return; }
      if (m.id === 'rooftop') {
        // trăng
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const mg = ctx.createRadialGradient(-520, -560, 10, -520, -560, 150);
        mg.addColorStop(0, 'rgba(210,235,255,.9)');
        mg.addColorStop(0.35, 'rgba(150,195,255,.25)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(-520, -560, 150, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#e6f1ff'; ctx.beginPath(); ctx.arc(-520, -560, 46, 0, 6.283); ctx.fill();
        ctx.restore();
        // skyline
        ctx.fillStyle = '#070c18';
        let x = -1400;
        let seed = 7;
        const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        while (x < 1500) {
          const w = 40 + rnd() * 80, h = 120 + rnd() * 300;
          ctx.fillRect(x, -h, w, h + 10);
          ctx.fillStyle = 'rgba(120,190,255,.35)';
          for (let wy = -h + 18; wy < -20; wy += 26) {
            for (let wx = x + 8; wx < x + w - 8; wx += 16) {
              if (rnd() > 0.55) ctx.fillRect(wx, wy, 4, 6);
            }
          }
          ctx.fillStyle = '#070c18';
          x += w + 10 + rnd() * 26;
        }
      } else if (m.id === 'shrine') {
        const hg = ctx.createRadialGradient(-300, -420, 20, -300, -420, 280);
        hg.addColorStop(0, 'rgba(255,150,90,.10)');
        hg.addColorStop(1, 'rgba(255,120,60,0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(-300, -420, 280, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#120a0c';
        for (let i = -2; i <= 2; i++) {
          const gx = i * 460 + 230;
          ctx.fillRect(gx - 8, -360, 16, 360);
          ctx.fillRect(gx - 90, -360, 180, 12);
          ctx.fillRect(gx - 70, -400, 140, 10);
        }
        // đèn lồng
        for (let i = -3; i <= 3; i++) {
          const lx = i * 260 + 40, ly = -300 + Math.sin(t + i) * 6;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 60);
          lg.addColorStop(0, 'rgba(255,140,80,.55)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 60, 0, 6.283); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#ff9d5c'; ctx.beginPath(); ctx.ellipse(lx, ly, 9, 13, 0, 0, 6.283); ctx.fill();
        }
      } else if (m.id === 'forge') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(0, -40, 20, 0, -40, 620);
        fg.addColorStop(0, 'rgba(255,110,40,.20)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg; ctx.fillRect(-1600, -900, 3200, 1000);
        ctx.restore();
        for (let i = -2; i <= 2; i++) {
          const px = i * 520 + 260;
          const pg = ctx.createLinearGradient(px, -720, px, 0);
          pg.addColorStop(0, 'rgba(10,5,3,0)');
          pg.addColorStop(0.45, 'rgba(12,6,4,.85)');
          pg.addColorStop(1, 'rgba(8,4,3,.95)');
          ctx.fillStyle = pg;
          ctx.fillRect(px - 10, -720, 20, 720);
          ctx.fillRect(px - 86, -430, 172, 12);
        }
        for (let i = 0; i < 6; i++) {
          const cx = -700 + i * 280;
          ctx.strokeStyle = 'rgba(255,140,70,.18)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx, -700); ctx.lineTo(cx + 6, -520); ctx.stroke();
        }
      } else if (m.id === 'storm') {
        // mây bão + núi + sét
        ctx.fillStyle = 'rgba(120,160,210,.06)';
        for (let i = -3; i <= 3; i++) {
          const cx = i * 420 + Math.sin(t * 0.3 + i) * 40;
          ctx.beginPath(); ctx.ellipse(cx, -520 + (i % 2) * 60, 260, 70, 0, 0, 6.283); ctx.fill();
        }
        ctx.fillStyle = '#050a12';
        ctx.beginPath();
        ctx.moveTo(-1400, 0);
        for (let x = -1400; x <= 1500; x += 120) ctx.lineTo(x, -120 - Math.abs(Math.sin(x * 0.011)) * 260);
        ctx.lineTo(1500, 0); ctx.closePath(); ctx.fill();
        if (Math.random() < 0.014) {
          const bx = -600 + Math.random() * 1200;
          FX().bolt(bx + 100, -800, bx, -40, '#bfe9ff', 0.14, 3);
          FX().flash(0.09, '#cfeaff');
        }
      } else if (m.id === 'abyss') {
        // nham thạch
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createLinearGradient(0, -260, 0, 40);
        lg.addColorStop(0, 'rgba(255,70,20,0)');
        lg.addColorStop(0.7, 'rgba(255,80,25,.22)');
        lg.addColorStop(1, 'rgba(255,150,40,.4)');
        ctx.fillStyle = lg; ctx.fillRect(-1600, -260, 3200, 300);
        ctx.restore();
        ctx.fillStyle = '#0c0403';
        for (let i = -3; i <= 3; i++) {
          const px = i * 380 + 180;
          ctx.beginPath();
          ctx.moveTo(px - 90, 0); ctx.lineTo(px - 40, -240 - (i % 2) * 90);
          ctx.lineTo(px + 20, -180); ctx.lineTo(px + 80, 0); ctx.closePath(); ctx.fill();
        }
        if (Math.random() < 0.02) FX().trail(-800 + Math.random() * 1600, -60, '#ff7a2f', 5);
      } else {
        // void
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const rg0 = ctx.createRadialGradient(120, -520, 40, 120, -520, 440);
        rg0.addColorStop(0, 'rgba(215,175,255,.20)');
        rg0.addColorStop(0.4, 'rgba(140,80,255,.10)');
        rg0.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg0;
        ctx.beginPath(); ctx.arc(120, -520, 440, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(190,140,255,.28)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(120, -520, 196, 0, 6.283); ctx.stroke();
        ctx.beginPath(); ctx.arc(120, -520, 158, 0.4, 4.2); ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const cx = -900 + i * 460, cy = -520 + Math.sin(t * 0.3 + i) * 40;
          const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
          rg.addColorStop(0, 'rgba(150,90,255,.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 260, 0, 6.283); ctx.fill();
        }
        ctx.restore();
        // pha lê trôi
        for (let i = 0; i < 9; i++) {
          const cx = -1000 + i * 240, cy = -420 + Math.sin(t * 0.6 + i * 1.7) * 60;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.2 + i);
          ctx.fillStyle = 'rgba(176,107,255,.16)';
          ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(16, 0); ctx.lineTo(0, 34); ctx.lineTo(-16, 0); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(210,170,255,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    },


    drawThemedFar(ctx, m, t) {
      const A = m.accent;
      const glow = (x, y, r, c, a) => {
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a == null ? 1 : a;
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.restore();
      };

      if (m.theme === 'crystal') {
        if (!this._causticGrad) {
          const g = ctx.createLinearGradient(0, -900, 0, -80);
          g.addColorStop(0, 'rgba(95,229,208,0)');
          g.addColorStop(0.6, 'rgba(95,229,208,.10)');
          g.addColorStop(1, 'rgba(95,229,208,0)');
          this._causticGrad = g;
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = this._causticGrad;
        for (let i = 0; i < 5; i++) {
          const x = -900 + i * 420 + Math.sin(t * 0.4 + i) * 34;
          ctx.save(); ctx.translate(x, 0);
          ctx.beginPath(); ctx.moveTo(-40, -900); ctx.lineTo(40, -900);
          ctx.lineTo(150, -80); ctx.lineTo(-150, -80); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
        for (let i = -3; i <= 3; i++) {
          const x = i * 360 + 180, h = 260 + ((i + 3) % 3) * 110;
          ctx.beginPath();
          ctx.moveTo(x - 34, 0); ctx.lineTo(x - 16, -h); ctx.lineTo(x, -h - 70);
          ctx.lineTo(x + 16, -h); ctx.lineTo(x + 34, 0); ctx.closePath();
          ctx.fillStyle = 'rgba(9,42,54,.88)'; ctx.fill();
          ctx.strokeStyle = 'rgba(95,229,208,.38)'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x, -h - 70); ctx.lineTo(x, 0); ctx.stroke();
        }
        glow(-520, -620, 130, 'rgba(120,255,230,.35)', .7);
      } else if (m.theme === 'bamboo') {
        glow(560, -620, 150, 'rgba(220,255,225,.75)', .8);
        ctx.fillStyle = '#dcefdc';
        ctx.beginPath(); ctx.arc(560, -620, 46, 0, 6.283); ctx.fill();
        for (let i = -4; i <= 4; i++) {
          const x = i * 250 + (i % 2) * 60, h = 420 + ((i + 4) % 3) * 110;
          ctx.fillStyle = '#10231c';
          ctx.fillRect(x - 9, -h, 18, h);
          ctx.strokeStyle = 'rgba(159,224,138,.22)'; ctx.lineWidth = 1;
          for (let y = -h + 34; y < -20; y += 62) {
            ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 46, y - 18); ctx.lineTo(x + 12, y - 10); ctx.closePath();
            ctx.fillStyle = 'rgba(110,180,100,.25)'; ctx.fill();
          }
        }
      } else if (m.theme === 'ice') {
        for (let i = -3; i <= 3; i++) {
          const x = i * 330 + 160;
          ctx.beginPath();
          ctx.moveTo(x - 96, 0); ctx.lineTo(x - 96, -420);
          ctx.quadraticCurveTo(x, -590, x + 96, -420);
          ctx.lineTo(x + 96, 0);
          ctx.fillStyle = 'rgba(16,38,62,.82)'; ctx.fill();
          ctx.strokeStyle = 'rgba(185,230,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = 'rgba(120,180,240,.20)';
          ctx.fillRect(x - 52, -390, 104, 150);
          ctx.fillStyle = 'rgba(210,240,255,.30)';
          ctx.beginPath(); ctx.moveTo(x - 52, -390); ctx.lineTo(x, -300); ctx.lineTo(x + 52, -390); ctx.closePath(); ctx.fill();
        }
        glow(0, -720, 240, 'rgba(200,240,255,.28)', .8);
      } else if (m.theme === 'neon') {
        let seed = 21;
        const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        for (let layer = 0; layer < 2; layer++) {
          ctx.fillStyle = layer ? '#0b0719' : '#080513';
          let x = -1500;
          while (x < 1500) {
            const w = 70 + rnd() * 110, h = (layer ? 190 : 300) + rnd() * 260;
            ctx.fillRect(x, -h, w, h);
            ctx.fillStyle = rnd() > .5 ? 'rgba(255,94,208,.35)' : 'rgba(95,200,255,.32)';
            for (let wy = -h + 20; wy < -24; wy += 30) {
              if (rnd() > .45) ctx.fillRect(x + 6, wy, w - 12, 3);
            }
            ctx.fillStyle = layer ? '#0b0719' : '#080513';
            x += w + 12 + rnd() * 30;
          }
        }
        glow(420, -520, 180, 'rgba(255,94,208,.30)', .8);
      } else if (m.theme === 'observatory') {
        ctx.save(); ctx.translate(0, -520);
        ctx.strokeStyle = 'rgba(255,215,122,.28)'; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.ellipse(0, 0, 520 - i * 95, 210 - i * 38, 0, 0, 6.283); ctx.stroke();
        }
        for (let i = 0; i < 22; i++) {
          const a = i * 2.399, rr = 120 + (i % 5) * 78;
          ctx.fillStyle = i % 3 ? 'rgba(255,240,190,.6)' : 'rgba(170,190,255,.5)';
          ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * .45, i % 4 === 0 ? 3 : 1.7, 0, 6.283); ctx.fill();
        }
        ctx.restore();
        ctx.fillStyle = '#141430';
        ctx.fillRect(-170, -260, 340, 260);
        ctx.fillStyle = '#0b0b1e';
        ctx.beginPath(); ctx.moveTo(-200, -260); ctx.lineTo(0, -350); ctx.lineTo(200, -260); ctx.closePath(); ctx.fill();
        glow(0, -430, 100, 'rgba(255,215,122,.35)', .8);
      } else if (m.theme === 'ruins') {
        for (let i = -2; i <= 2; i++) {
          const x = i * 520 + 120, y = -260 + Math.sin(t * 0.3 + i) * 16;
          ctx.fillStyle = 'rgba(225,235,245,.08)';
          ctx.beginPath(); ctx.ellipse(x - 180, y - 130, 190, 34, 0, 0, 6.283); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x + 210, y - 210, 150, 26, 0, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#1a2430';
          ctx.beginPath();
          ctx.moveTo(x - 120, y); ctx.lineTo(x - 70, y - 26); ctx.lineTo(x + 90, y - 26);
          ctx.lineTo(x + 140, y + 8); ctx.lineTo(x + 40, y + 34); ctx.lineTo(x - 90, y + 30);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,194,122,.25)'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.strokeStyle = 'rgba(200,215,230,.30)';
          ctx.beginPath(); ctx.moveTo(x + 120, y + 6); ctx.lineTo(x + 320, y - 30); ctx.stroke();
        }
        glow(620, -560, 240, 'rgba(255,220,160,.30)', .8);
      }
    },


    drawPlatforms(ctx) {
      const m = this.map;
      if (!m.platforms || !m.platforms.length) return;
      const A = m.accent;
      for (const pf of m.platforms) {
        const x = pf.x - pf.w / 2, y = pf.y, w = pf.w;
        // đế đỡ
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = A; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 22, y + 4); ctx.lineTo(x + 54, y + 46);
        ctx.moveTo(x + w - 22, y + 4); ctx.lineTo(x + w - 54, y + 46);
        ctx.stroke();
        ctx.restore();
        // thân bục
        const g = ctx.createLinearGradient(0, y, 0, y + 30);
        g.addColorStop(0, 'rgba(30,42,58,.98)');
        g.addColorStop(1, 'rgba(6,9,15,.95)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + w, y);
        ctx.lineTo(x + w - 12, y + 22); ctx.lineTo(x + 12, y + 22);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = A; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.6; ctx.stroke();
        // mép sáng
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.78; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(x + 4, y - 1); ctx.lineTo(x + w - 4, y - 1); ctx.stroke();
        ctx.strokeStyle = A; ctx.globalAlpha = 0.4; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + w - 8, y); ctx.stroke();
        ctx.restore();
        // vạch mốc
        ctx.globalAlpha = 0.28; ctx.strokeStyle = A; ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
          const vx = x + (w / 4) * i;
          ctx.beginPath(); ctx.moveTo(vx, y + 6); ctx.lineTo(vx, y + 18); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    },

    drawFloor(ctx) {
      const m = this.map, half = m.width / 2;
      ctx.save();
      // nền sàn
      const g = ctx.createLinearGradient(0, 0, 0, 300);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.1, 'rgba(6,9,16,.72)');
      g.addColorStop(1, 'rgba(2,3,6,.96)');
      ctx.fillStyle = g;
      ctx.fillRect(-half - 400, 0, m.width + 800, 460);

      // đường sàn phát sáng
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = m.accent; ctx.globalAlpha = 0.25; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(-half - 300, 0); ctx.lineTo(half + 300, 0); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.lineWidth = 2.4; ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-half - 300, 0); ctx.lineTo(half + 300, 0); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.strokeStyle = m.accent;
      ctx.beginPath(); ctx.moveTo(-half - 300, 3); ctx.lineTo(half + 300, 3); ctx.stroke();
      ctx.restore();

      // lưới sàn phối cảnh
      ctx.save();
      ctx.globalAlpha = 0.09;
      ctx.strokeStyle = m.accent; ctx.lineWidth = 1;
      for (let i = -12; i <= 12; i++) {
        ctx.beginPath(); ctx.moveTo(i * 150, 0); ctx.lineTo(i * 430, 560); ctx.stroke();
      }
      for (let j = 1; j <= 6; j++) {
        const yy = j * j * 12;
        ctx.beginPath(); ctx.moveTo(-2400, yy); ctx.lineTo(2400, yy); ctx.stroke();
      }
      ctx.restore();

      // hoa văn sàn riêng theo chủ đề
      if (m.theme) {
        ctx.save();
        ctx.globalAlpha = 0.14; ctx.strokeStyle = m.accent; ctx.lineWidth = 1;
        if (m.theme === 'ice' || m.theme === 'crystal') {
          for (let i = -8; i <= 8; i++) {
            ctx.beginPath(); ctx.moveTo(i * 190, 0); ctx.lineTo(i * 190 + 90, 70); ctx.lineTo(i * 190 + 160, 0); ctx.stroke();
          }
        } else if (m.theme === 'neon') {
          for (let j = 1; j <= 4; j++) {
            ctx.beginPath(); ctx.moveTo(-2400, j * j * 18); ctx.lineTo(2400, j * j * 18); ctx.stroke();
          }
        } else if (m.theme === 'observatory') {
          for (let r = 90; r <= 450; r += 90) {
            ctx.beginPath(); ctx.ellipse(0, 160, r, r * 0.32, 0, 0, 6.283); ctx.stroke();
          }
        } else if (m.theme === 'ruins') {
          for (let i = -6; i <= 6; i++) {
            ctx.strokeRect(i * 210 - 80, 10, 160, 54);
          }
        } else {
          for (let i = -8; i <= 8; i++) {
            ctx.beginPath(); ctx.ellipse(i * 190, 26, 26, 8, 0, 0, 6.283); ctx.stroke();
          }
        }
        ctx.restore();
      }

      // cột mốc giới hạn
      ctx.save();
      ctx.globalAlpha = 0.5;
      for (const sgn of [-1, 1]) {
        const px = sgn * half;
        const gg = ctx.createLinearGradient(px, -220, px, 0);
        gg.addColorStop(0, 'rgba(0,0,0,0)');
        gg.addColorStop(1, m.accent);
        ctx.fillStyle = gg; ctx.fillRect(px - 2, -220, 4, 220);
      }
      ctx.restore();
    },

    drawReflection(ctx) {
      if (this.aspect < 0.9) return;
      ctx.save();
      ctx.beginPath(); ctx.rect(-3000, 0, 6000, 420); ctx.clip();
      ctx.scale(1, -1);
      ctx.globalAlpha = 0.11;
      for (const f of this.fighters) f.draw(ctx, 0.9, true);
      ctx.restore();
      ctx.save();
      const g = ctx.createLinearGradient(0, 0, 0, 240);
      g.addColorStop(0, 'rgba(4,6,12,.35)');
      g.addColorStop(1, 'rgba(2,3,6,1)');
      ctx.fillStyle = g; ctx.fillRect(-3000, 0, 6000, 260);
      ctx.restore();
    },

    drawFore(ctx) {
      const m = this.map;
      if (m.id === 'rooftop') {
        ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = 'rgba(150,200,255,.25)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          const x = -1200 + i * 480;
          ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x - 40, 120); ctx.stroke();
        }
        ctx.restore();
      }
    },

    drawShadows(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      for (const f of this.fighters) {
        const h = Math.max(0, -f.y);
        const k = Math.max(0.25, 1 - h / 420);
        ctx.globalAlpha = 0.5 * k;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(f.x, 2, 30 * k + 8, 7 * k + 2, 0, 0, 6.283);
        ctx.fill();
      }
      ctx.restore();
    },

    drawFields(ctx) {
      const t = FX().t;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const f of this.fields) {
        const k = 1 - f.t / (f.max || 1);
        const age = f.t;
        const a = Math.max(0, Math.min(1, f.life / f.max * 1.6));
        ctx.globalAlpha = a;
        const col = f.color;
        switch (f.kind) {
          case 'pillar': {
            const w = 46 + Math.sin(t * 40) * 6;
            const g = ctx.createLinearGradient(0, -900, 0, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)');
            g.addColorStop(0.6, col);
            g.addColorStop(1, '#ffffff');
            ctx.fillStyle = g;
            ctx.fillRect(f.x - w / 2, -900, w, 900);
            ctx.globalAlpha = a * 0.4;
            ctx.fillRect(f.x - w, -900, w * 2, 900);
            ctx.globalAlpha = a;
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
            for (let i = 0; i < 4; i++) {
              const bx = f.x + Math.sin(t * 8 + i * 2) * 40;
              FX().bolt(bx, -900, bx + 10, 0, col, 0.1, 2);
            }
            break;
          }
          case 'nova': case 'shadownova': case 'bloodnova': case 'explosion': {
            const r = f.r * Math.min(1, age / 0.22);
            ctx.globalAlpha = a * 0.85;
            const g = ctx.createRadialGradient(f.x, 0, 4, f.x, 0, Math.max(8, r));
            g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.ellipse(f.x, 0, r, r * 0.42, 0, 0, 6.283); ctx.fill();
            ctx.globalAlpha = a;
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * k;
            ctx.beginPath(); ctx.ellipse(f.x, 0, r * 1.05, r * 0.44, 0, 0, 6.283); ctx.stroke();
            break;
          }
          case 'shock': {
            const r = f.r * Math.min(1, age / 0.25);
            ctx.globalAlpha = a;
            ctx.strokeStyle = col; ctx.lineWidth = 10 * k + 2;
            ctx.beginPath(); ctx.ellipse(f.x, 0, r, r * 0.34, 0, 0, 6.283); ctx.stroke();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.ellipse(f.x, 0, r * 0.92, r * 0.3, 0, 0, 6.283); ctx.stroke();
            break;
          }
          case 'spikes': {
            ctx.globalAlpha = a;
            ctx.fillStyle = col;
            for (let i = 0; i < 6; i++) {
              const sx = f.x + (i - 2.5) * (f.r / 3.2);
              const hgt = (60 + Math.sin(i * 2.3) * 26) * Math.min(1, age / 0.12);
              ctx.beginPath();
              ctx.moveTo(sx - 16, 0); ctx.lineTo(sx, -hgt); ctx.lineTo(sx + 16, 0);
              ctx.closePath(); ctx.fill();
            }
            break;
          }
          case 'meteor': case 'meteors': {
            ctx.globalAlpha = a;
            const my = -700 + Math.min(1, age / 0.4) * 700;
            const g = ctx.createRadialGradient(f.x, my, 4, f.x, my, 60);
            g.addColorStop(0, '#fff'); g.addColorStop(0.4, col); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(f.x, Math.max(-40, my), 60, 0, 6.283); ctx.fill();
            break;
          }
          case 'rift': {
            ctx.globalAlpha = a;
            ctx.strokeStyle = col; ctx.lineWidth = 8 * k + 2;
            ctx.beginPath();
            for (let i = 0; i <= 12; i++) {
              const px = f.x - f.r + (f.r * 2) * (i / 12);
              const py = Math.sin(i * 2.7 + f.seed) * 14;
              i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
            }
            ctx.stroke();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
            break;
          }
          case 'static': case 'ring': case 'trap': case 'gust': {
            ctx.globalAlpha = a * 0.8;
            ctx.strokeStyle = col; ctx.lineWidth = 3;
            const rr = f.r * (f.kind === 'ring' ? Math.min(1, age / 0.3) : 1);
            ctx.beginPath(); ctx.ellipse(f.x, 0, rr, rr * 0.36, 0, 0, 6.283); ctx.stroke();
            ctx.globalAlpha = a * 0.25;
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.ellipse(f.x, 0, rr, rr * 0.36, 0, 0, 6.283); ctx.fill();
            if (f.kind === 'static') {
              for (let i = 0; i < 5; i++) {
                const ang = t * 3 + i * 1.25;
                const px = f.x + Math.cos(ang) * rr * 0.8, py = -40 + Math.sin(ang) * rr * 0.3;
                FX().bolt(px, py, px + (Math.random() - 0.5) * 60, py - 40, col, 0.06, 1.6);
              }
            }
            break;
          }
          case 'tornado': {
            ctx.globalAlpha = a * 0.7;
            for (let i = 0; i < 5; i++) {
              const yy = -i * 40 - 10;
              const rr = 30 + i * 14;
              ctx.strokeStyle = i % 2 ? col : '#ffffff';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.ellipse(f.x + Math.sin(t * 6 + i) * 10, yy, rr, rr * 0.28, 0, 0, 6.283);
              ctx.stroke();
            }
            break;
          }
          case 'pool': {
            ctx.globalAlpha = a * 0.6;
            const g = ctx.createRadialGradient(f.x, 0, 4, f.x, 0, f.r);
            g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.ellipse(f.x, 0, f.r, f.r * 0.34, 0, 0, 6.283); ctx.fill();
            break;
          }
          case 'smoke': {
            ctx.globalAlpha = a * 0.3;
            ctx.fillStyle = col;
            for (let i = 0; i < 6; i++) {
              const ang = i * 1.05 + t;
              ctx.beginPath();
              ctx.arc(f.x + Math.cos(ang) * f.r * 0.6, -30 + Math.sin(ang) * f.r * 0.25, 26 + i * 3, 0, 6.283);
              ctx.fill();
            }
            break;
          }
          case 'bloodrain': {
            ctx.globalAlpha = a;
            ctx.strokeStyle = col; ctx.lineWidth = 3;
            for (let i = 0; i < 12; i++) {
              const px = f.x - f.r + (i / 11) * f.r * 2;
              const py = -((t * 700 + i * 90) % 600);
              ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + 26); ctx.stroke();
            }
            break;
          }
          case 'bloodmoon': {
            ctx.globalAlpha = a;
            const g = ctx.createRadialGradient(f.x, -260, 20, f.x, -260, 180);
            g.addColorStop(0, '#fff'); g.addColorStop(0.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, -260, 180, 0, 6.283); ctx.fill();
            break;
          }
          default: {
            ctx.globalAlpha = a * 0.7;
            ctx.strokeStyle = col; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(f.x, 0, f.r * Math.min(1, age / 0.2), f.r * 0.35, 0, 0, 6.283); ctx.stroke();
          }
        }
      }
      ctx.restore();
    },

    drawProjs(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of this.projs) {
        if (p.delay > 0) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = 1;
        const c = p.color;
        if (p.kind === 'arrow' || p.kind === 'pierce') {
          ctx.rotate(p.angle);
          ctx.strokeStyle = c; ctx.lineWidth = p.kind === 'pierce' ? 6 : 4;
          ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(16, 0); ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(12, -6); ctx.lineTo(12, 6); ctx.closePath(); ctx.fill();
        } else if (p.kind === 'crescent') {
          ctx.rotate(p.angle);
          ctx.strokeStyle = c; ctx.lineWidth = 10;
          ctx.beginPath(); ctx.arc(0, 0, 26, -1.1, 1.1); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(0, 0, 30, -0.9, 0.9); ctx.stroke();
        } else if (p.kind === 'wave') {
          ctx.strokeStyle = c; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.arc(0, 8, 26, -1.5, 1.5); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 8, 32, -1.2, 1.2); ctx.stroke();
        } else if (p.kind === 'ghost') {
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = c;
          ctx.beginPath(); ctx.ellipse(0, 0, 20, 30, 0, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(6, -4, 4, 0, 6.283); ctx.fill();
        } else if (p.kind === 'shard') {
          ctx.rotate(p.spin);
          ctx.fillStyle = c;
          ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(7, 0); ctx.lineTo(0, 14); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
        } else {
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.r * 2.2);
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, c); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, p.r * 2.2, 0, 6.283); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, p.r * 0.7, 0, 6.283); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    },

    drawBoxes(ctx) {
      ctx.save();
      ctx.lineWidth = 1.5;
      for (const f of this.fighters) {
        const h = f.hurtbox();
        ctx.strokeStyle = 'rgba(90,220,255,.85)';
        ctx.strokeRect(h.x, h.y, h.w, h.h);
        if (f.move) {
          const m = f.move;
          if (f.moveFrame >= m.startup && f.moveFrame <= m.startup + m.active) {
            if (m.type !== 'shot' && m.type !== 'aoe' && m.type !== 'field' && m.type !== 'buff') {
              const b = this.hitbox(f, m);
              ctx.strokeStyle = 'rgba(255,80,110,.95)';
              ctx.strokeRect(b.x, b.y, b.w, b.h);
              ctx.fillStyle = 'rgba(255,80,110,.16)';
              ctx.fillRect(b.x, b.y, b.w, b.h);
            }
          }
        }
      }
      ctx.restore();
    },

    drawVignette(ctx, W, H) {
      if (!this._vigGrad || this._vigKey !== W + ':' + H) {
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,.55)');
        this._vigGrad = g; this._vigKey = W + ':' + H;
      }
      ctx.fillStyle = this._vigGrad;
      ctx.fillRect(0, 0, W, H);
    },

    drawOffscreen(ctx, W, H, s) {
      for (const f of this.fighters) {
        const px = (f.x - this.cam.x) * s + W / 2;
        const py = (f.y - 60 - this.cam.y) * s + H / 2;
        const pad = 40;
        if (px > pad && px < W - pad && py > pad && py < H - pad) continue;
        const cx = Math.max(pad, Math.min(W - pad, px));
        const cy = Math.max(pad, Math.min(H - pad, py));
        const ang = Math.atan2(py - H / 2, px - W / 2);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = f.char.color;
        ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    },

    healAll() {
      for (const f of this.fighters) {
        f.hp = f.maxHp; f.dead = false; f.hitstun = 0;
        f.state = 'idle'; f.move = null; f.status = { burn: 0, burnDps: 0, burnSrc: null, slow: 0, slowK: 0 };
      }
      FX().burst(this.fighters[0].x, this.fighters[0].y - 70, this.fighters[0].char.color, 1, 18);
      FX().burst(this.fighters[1].x, this.fighters[1].y - 70, this.fighters[1].char.color, 1, 18);
    },

    pushDummy() {
      const d = this.fighters[1];
      d.x += 150; d.vx = 0; d.hitstun = 0; d.state = 'idle'; d.move = null;
      FX().burst(d.x, d.y - 60, d.char.color, 0.7, 12);
    },

    buildDemoQueue(char) {
      const q = [['dash', 'n'], ['attack', 'n'], ['attack', 'fwd'], ['attack', 'up'], ['attack', 'down'], ['jump', 'n']];
      for (const s of ['s1', 's2', 's3']) for (const d of ['n', 'up', 'down', 'fwd']) q.push([s, d]);
      for (const d of ['n', 'up', 'down']) q.push(['ult', d]);
      return q;
    },

    demoMoveName(char, action, dir) {
      const dlabel = { n: 'trung tính', up: 'giữ ↑', down: 'giữ ↓', fwd: 'giữ →' }[dir] || dir;
      if (action === 'jump') return 'Nhảy';
      if (action === 'dash') return 'Lướt';
      if (action === 'attack') return 'Đánh thường · ' + dlabel;
      if (action === 'ult') return 'TUYỆT KỸ · ' + char.ult.name + ' · ' + dlabel;
      const idx = { s1: 0, s2: 1, s3: 2 }[action];
      const sk = char.skills[idx];
      const m = sk.variants[dir] || sk.variants.n;
      return sk.name + ' · ' + dlabel + ' · ' + m.name;
    },

    resetRound() {
      const a = this.fighters[0], b = this.fighters[1];
      a.reset(-170, 1);
      b.reset(170, -1);
      a.energy = 20; b.energy = 20;
      if (this.mode === 'demo') { b.maxHp = 999999; b.hp = 999999; }
      this.projs.length = 0;
      this.fields.length = 0;
      this.time = 99;
      this.evId = 0;
      if (window.HA.VFX) window.HA.VFX.reset();
      this.hitstop = 0;
      this.slow = 1;
      this.slowTimer = 0;
      this.cam.x = 0;
      this.cam.y = -160;
      if (window.HA.FX && window.HA.FX.clear) window.HA.FX.clear();
      if (window.HA.PFX && window.HA.PFX.clear) window.HA.PFX.clear();
    },

    destroy() {
      this.running = false;
      this.session = (this.session || 0) + 1;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
      window.removeEventListener('keydown', this._kd);
      window.removeEventListener('keyup', this._ku);
      window.removeEventListener('blur', this._blur);
      window.removeEventListener('resize', this._resize);
    }
  };

  window.HA = window.HA || {};
  window.HA.Match = Match;
})();
