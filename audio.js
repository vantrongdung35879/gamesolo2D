/* Hustle Arena — audio.js — toàn bộ âm thanh tổng hợp bằng WebAudio, không cần asset ngoài. */
(function () {
  'use strict';
  const A = {
    ctx: null, master: null, sfxGain: null, musGain: null, ready: false,
    musicOn: true, musicVol: 0.35, sfxVol: 0.8, masterVol: 0.9,
    _noise: null, _timer: null, _step: 0,

    init() {
      if (this.ready) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.masterVol;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.master);
      this.musGain = this.ctx.createGain(); this.musGain.gain.value = this.musicVol;
      this.musGain.connect(this.master);
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noise = buf;
      this.ready = true;
    },

    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },

    setVol(kind, v) {
      if (kind === 'master') { this.masterVol = v; if (this.master) this.master.gain.value = v; }
      if (kind === 'sfx') { this.sfxVol = v; if (this.sfxGain) this.sfxGain.gain.value = v; }
      if (kind === 'music') { this.musicVol = v; if (this.musGain) this.musGain.gain.value = v; }
    },

    tone(freq, dur, type, gain, slideTo, delay) {
      if (!this.ready) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, gain || 0.2), t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.sfxGain);
      o.start(t0); o.stop(t0 + dur + 0.02);
    },

    noise(dur, filterFreq, gain, q, slideTo) {
      if (!this.ready) return;
      const t0 = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noise;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = q || 1;
      f.frequency.setValueAtTime(filterFreq, t0);
      if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, slideTo), t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain || 0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.sfxGain);
      src.start(t0); src.stop(t0 + dur);
    },

    sfx(name) {
      if (!this.ready) return;
      switch (name) {
        case 'slash': this.noise(0.16, 2600, 0.22, 1.2, 700); break;
        case 'swing': this.noise(0.13, 3400, 0.16, 1.6, 900); break;
        case 'heavy': this.noise(0.3, 900, 0.34, 0.8, 120); this.tone(90, 0.24, 'sine', 0.3, 40); break;
        case 'light': this.noise(0.09, 2100, 0.24, 1.1, 600); this.tone(220, 0.07, 'triangle', 0.1, 120); break;
        case 'hit': this.noise(0.12, 1500, 0.3, 0.9, 300); this.tone(150, 0.1, 'square', 0.14, 60); break;
        case 'launcher': this.noise(0.22, 1200, 0.26, 0.7, 2400); this.tone(180, 0.22, 'sine', 0.16, 520); break;
        case 'teleport': this.tone(880, 0.16, 'sine', 0.13, 180); this.noise(0.14, 4200, 0.12, 2, 900); break;
        case 'projectile': this.tone(620, 0.18, 'sawtooth', 0.1, 240); this.noise(0.12, 2800, 0.14, 1.5, 800); break;
        case 'block': this.tone(820, 0.09, 'square', 0.12, 520); this.noise(0.08, 3200, 0.16, 2); break;
        case 'parry': this.tone(1320, 0.35, 'sine', 0.22, 1980); this.tone(1980, 0.28, 'sine', 0.12, 2640); break;
        case 'jump': this.tone(300, 0.1, 'triangle', 0.1, 520); break;
        case 'dash': this.noise(0.18, 700, 0.22, 0.6, 2200); break;
        case 'ult': this.tone(110, 0.6, 'sawtooth', 0.1, 440); this.noise(0.6, 400, 0.16, 0.5, 3000); break;
        case 'ko': this.tone(70, 1.1, 'sine', 0.4, 30); this.noise(0.8, 600, 0.3, 0.4, 80); break;
        case 'elem_loi': this.tone(1400, 0.12, 'square', 0.08, 2600); this.noise(0.1, 5200, 0.12, 2); break;
        case 'elem_hoa': this.noise(0.26, 700, 0.18, 0.6, 220); break;
        case 'elem_bang': this.tone(1800, 0.2, 'sine', 0.09, 700); this.noise(0.12, 6000, 0.08, 3); break;
        case 'elem_phong': this.noise(0.18, 1800, 0.16, 0.8, 3200); break;
        case 'elem_huyet': this.tone(140, 0.28, 'sawtooth', 0.12, 70); this.noise(0.18, 500, 0.12, 0.7); break;
        case 'elem_quang': this.tone(880, 0.26, 'sine', 0.11, 1760); this.tone(1320, 0.2, 'sine', 0.06, 2200); break;
        case 'ui': this.tone(660, 0.06, 'square', 0.06, 880); break;
        case 'select': this.tone(520, 0.08, 'triangle', 0.09, 780); break;
        default: break;
      }
    },

    // BGM: vòng hợp âm tối giản + arpeggio, lập trình bằng scheduler
    startMusic() {
      if (!this.ready || this._timer) return;
      this._step = 0;
      const bpm = 96, spb = 60 / bpm / 2;
      const scale = [0, 3, 5, 7, 10, 12, 15];
      const root = 55;
      const tick = () => {
        if (!this.musicOn) return;
        const s = this._step++;
        const t0 = this.ctx.currentTime;
        if (s % 8 === 0) {
          const bass = root * (s % 32 === 0 ? 1 : s % 32 === 16 ? 1.189 : 1);
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'sine'; o.frequency.value = bass;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + spb * 7);
          o.connect(g); g.connect(this.musGain); o.start(t0); o.stop(t0 + spb * 8);
        }
        if (s % 2 === 0) {
          const n = scale[(s * 3) % scale.length];
          const f = root * 4 * Math.pow(2, n / 12);
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'triangle'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + spb * 2.2);
          o.connect(g); g.connect(this.musGain); o.start(t0); o.stop(t0 + spb * 3);
        }
        this._timer = setTimeout(tick, spb * 1000);
      };
      tick();
    },

    stopMusic() {
      if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    },

    setMusic(on) {
      this.musicOn = on;
      if (!on) this.stopMusic();
      else if (this.ready) this.startMusic();
    }
  };
  window.HA = window.HA || {};
  window.HA.Audio = A;
})();
