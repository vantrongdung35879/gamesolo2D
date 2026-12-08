/* Hustle Arena — minigames.js
 * 3 minigame chơi được thật, lưu điểm cao vào localStorage:
 *  1. Phản Xạ   — 10 lượt đo mili-giây.
 *  2. Chuỗi Hoàn Hảo — nhớ và lặp lại chuỗi phím, tăng dần.
 *  3. Đoán Nguyên Tố — 10 câu trắc nghiệm sinh từ data.js.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const KEY = 'ha_mini_best';
  const ARROWS = [
    { k: 'ArrowLeft', s: '←' }, { k: 'ArrowUp', s: '↑' },
    { k: 'ArrowDown', s: '↓' }, { k: 'ArrowRight', s: '→' }
  ];

  let current = null, alive = false, timer = 0, raf = 0;
  let rec = load();

  function load() {
    try { return Object.assign({ reaction: 0, rhythm: 0, quiz: 0 }, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return { reaction: 0, rhythm: 0, quiz: 0 }; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {} }
  function active() { return alive; }
  function sfx(n) { HA.Audio && HA.Audio.sfx(n || 'ui'); }

  const MENU = [
    { id: 'reaction', name: 'Phản Xạ', desc: 'Bấm thật nhanh khi tín hiệu bật. 10 lượt, tính trung bình.', icon: '⏱', unit: 'ms', lower: true },
    { id: 'rhythm', name: 'Chuỗi Hoàn Hảo', desc: 'Nhớ chuỗi phím và lặp lại. Chuỗi dài dần, 3 mạng.', icon: '⌨', unit: 'điểm', lower: false },
    { id: 'quiz', name: 'Đoán Nguyên Tố', desc: '10 câu hỏi sinh từ mô tả nguyên tố trong game.', icon: '?', unit: 'điểm', lower: false }
  ];

  function open(id) {
    HA.App.show('scr-mini');
    alive = true;
    renderMenu();
    if (id) start(id); else stop();
  }
  function close() { alive = false; stop(); }

  function renderMenu() {
    const box = $('#mini-menu');
    if (!box) return;
    box.innerHTML = MENU.map(m => `
      <button class="mini-card ${current === m.id ? 'on' : ''}" data-mini="${m.id}">
        <span class="mc-ico">${m.icon}</span>
        <b>${m.name}</b>
        <em>${m.desc}</em>
        <i>Kỷ lục: <b>${rec[m.id] ? rec[m.id] + ' ' + m.unit : '—'}</b></i>
      </button>`).join('') + `
      <div class="mini-record">
        <b>THÀNH TÍCH</b>
        <div>Phản xạ tốt nhất: <b>${rec.reaction ? rec.reaction + ' ms' : '—'}</b></div>
        <div>Chuỗi cao nhất: <b>${rec.rhythm || '—'}</b></div>
        <div>Quiz cao nhất: <b>${rec.quiz || '—'}/100</b></div>
        <button class="btn tiny" data-mini-reset>XOÁ KỶ LỤC</button>
      </div>`;
    box.querySelectorAll('[data-mini]').forEach(b => b.addEventListener('click', () => start(b.dataset.mini)));
    const rs = box.querySelector('[data-mini-reset]');
    if (rs) rs.addEventListener('click', () => {
      if (!confirm('Xoá toàn bộ kỷ lục minigame?')) return;
      rec = { reaction: 0, rhythm: 0, quiz: 0 }; save(); renderMenu();
    });
  }

  function stop() {
    if (timer) { clearTimeout(timer); clearInterval(timer); timer = 0; }
    if (raf) cancelAnimationFrame(raf); raf = 0;
    current = null;
    renderMenu();
  }
  function start(id) {
    stop();
    current = id;
    alive = true;
    renderMenu();
    if (id === 'reaction') startReaction();
    else if (id === 'rhythm') startRhythm();
    else startQuiz();
  }

  // ================= PHẢN XẠ =================
  function startReaction() {
    const stage = $('#mini-stage');
    const st = { round: 0, times: [], fouls: 0, waiting: false, t0: 0, state: 'idle' };
    stage.innerHTML = `
      <div class="mg-head"><b>PHẢN XẠ</b><span id="mg-info">Bấm khi ô chuyển XANH</span><span id="mg-score">0/10</span></div>
      <div class="mg-reaction" id="mg-pad"><div class="mg-pad-text">BẤM ĐỂ BẮT ĐẦU</div></div>
      <div class="mg-foot">
        <div class="mg-times" id="mg-times"></div>
        <button class="btn tiny" data-mini-back>← CHỌN TRÒ KHÁC</button>
      </div>`;
    const pad = $('#mg-pad');
    const info = $('#mg-info'), score = $('#mg-score'), times = $('#mg-times');
    stage.querySelector('[data-mini-back]').addEventListener('click', stop);

    const paint = () => {
      times.innerHTML = st.times.map((t, i) => `<span class="${t < 220 ? 'good' : t < 320 ? 'ok' : 'bad'}">${i + 1}: ${t}ms</span>`).join('');
    };
    const next = () => {
      if (!active() || current !== 'reaction') return;
      if (st.round >= 10) return finish();
      st.round++;
      score.textContent = (st.round - 1) + '/10';
      pad.className = 'mg-reaction wait';
      pad.querySelector('.mg-pad-text').textContent = 'CHỜ…';
      info.textContent = 'Đừng bấm sớm';
      st.waiting = false;
      const delay = 700 + Math.random() * 1900;
      timer = setTimeout(() => {
        if (!active()) return;
        st.waiting = true; st.t0 = performance.now();
        pad.className = 'mg-reaction go';
        pad.querySelector('.mg-pad-text').textContent = 'BẤM!';
        info.textContent = 'Ngay bây giờ!';
        sfx('select');
      }, delay);
    };
    const finish = () => {
      const avg = Math.round(st.times.reduce((a, b) => a + b, 0) / Math.max(1, st.times.length));
      const best = Math.min.apply(null, st.times);
      const foul = st.fouls;
      let rank = avg < 200 ? 'S' : avg < 260 ? 'A' : avg < 330 ? 'B' : 'C';
      pad.className = 'mg-reaction done';
      pad.innerHTML = `<div class="mg-done"><b>${avg} ms</b><span>trung bình · nhanh nhất ${best} ms</span><em>Hạng ${rank}${foul ? ' · ' + foul + ' lần bấm sớm' : ''}</em></div>`;
      info.textContent = 'Hoàn thành 10 lượt';
      if (!rec.reaction || avg < rec.reaction) { rec.reaction = avg; save(); }
      stage.querySelector('.mg-foot').insertAdjacentHTML('afterbegin', `<button class="btn btn-primary" data-mini-again>CHƠI LẠI</button>`);
      stage.querySelector('[data-mini-again]').addEventListener('click', () => start('reaction'));
      renderMenu();
    };
    const hit = () => {
      if (!active() || current !== 'reaction') return;
      if (st.round === 0 && !st.waiting && st.times.length === 0) { next(); return; }
      if (!st.waiting) {
        // bấm sớm
        st.fouls++;
        info.textContent = 'Bấm sớm! Chờ ô xanh.';
        pad.className = 'mg-reaction foul';
        pad.querySelector('.mg-pad-text').textContent = 'SỚM QUÁ';
        clearTimeout(timer);
        timer = setTimeout(next, 700);
        return;
      }
      const t = Math.round(performance.now() - st.t0);
      st.times.push(t); st.waiting = false;
      paint(); sfx('hit');
      pad.className = 'mg-reaction wait';
      pad.querySelector('.mg-pad-text').textContent = t + ' ms';
      score.textContent = st.round + '/10';
      timer = setTimeout(next, 620);
    };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); hit(); });
    window.addEventListener('keydown', function onKey(e) {
      if (!active() || current !== 'reaction') { window.removeEventListener('keydown', onKey); return; }
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hit(); }
    });
    next();
  }

  // ================= CHUỖI HOÀN HẢO =================
  function startRhythm() {
    const stage = $('#mini-stage');
    const st = { seq: [], input: 0, level: 1, lives: 3, score: 0, showing: false };
    stage.innerHTML = `
      <div class="mg-head"><b>CHUỖI HOÀN HẢO</b><span id="mg-info">Xem chuỗi rồi lặp lại</span><span id="mg-score">0 điểm</span></div>
      <div class="mg-rhythm">
        <div class="mg-lives" id="mg-lives"></div>
        <div class="mg-seq" id="mg-seq"></div>
        <div class="mg-arrows">
          ${ARROWS.map(a => `<button class="mg-arrow" data-arrow="${a.k}">${a.s}</button>`).join('')}
        </div>
      </div>
      <div class="mg-foot">
        <button class="btn tiny" data-mini-back>← CHỌN TRÒ KHÁC</button>
        <span class="note">Phím mũi tên hoặc bấm nút. Sai 3 lần là hết.</span>
      </div>`;
    const seqBox = $('#mg-seq'), info = $('#mg-info'), scoreEl = $('#mg-score'), livesEl = $('#mg-lives');
    stage.querySelector('[data-mini-back]').addEventListener('click', stop);

    const paintLives = () => {
      livesEl.innerHTML = Array.from({ length: 3 }, (_, i) => `<i class="${i < st.lives ? 'on' : ''}"></i>`).join('');
    };
    const paintSeq = (reveal, typed) => {
      seqBox.innerHTML = st.seq.map((a, i) => {
        const arrow = ARROWS.find(x => x.k === a).s;
        const done = typed !== undefined && i < typed;
        const show = reveal || done;
        return `<span class="mg-step ${done ? 'done' : ''}">${show ? arrow : '•'}</span>`;
      }).join('');
    };
    const nextLevel = () => {
      if (!active() || current !== 'rhythm') return;
      st.level++;
      st.seq.push(ARROWS[(Math.random() * 4) | 0].k);
      st.input = 0; st.showing = true;
      paintSeq(true);
      info.textContent = 'Ghi nhớ chuỗi…';
      let i = 0;
      const blink = () => {
        if (!active()) return;
        if (i >= st.seq.length) {
          st.showing = false;
          paintSeq(false);
          info.textContent = 'Lặp lại chuỗi (' + st.seq.length + ')';
          return;
        }
        paintSeq(false);
        seqBox.children[i] && seqBox.children[i].classList.add('flash');
        sfx('ui');
        i++;
        timer = setTimeout(blink, 480);
      };
      timer = setTimeout(blink, 420);
    };
    const press = k => {
      if (!active() || current !== 'rhythm' || st.showing) return;
      if (k !== st.seq[st.input]) {
        st.lives--; paintLives(); sfx('block');
        info.textContent = 'Sai! Còn ' + st.lives + ' mạng';
        seqBox.classList.add('shake');
        setTimeout(() => seqBox.classList.remove('shake'), 300);
        if (st.lives <= 0) return gameOver();
        st.input = 0; paintSeq(false);
        return;
      }
      st.input++;
      paintSeq(false, st.input);
      sfx('hit');
      if (st.input >= st.seq.length) {
        st.score += 10 * st.level;
        scoreEl.textContent = st.score + ' điểm';
        info.textContent = 'Đúng! Chuỗi dài thêm…';
        st.input = 0;
        timer = setTimeout(nextLevel, 620);
      }
    };
    const gameOver = () => {
      st.showing = true;
      const lv = st.level;
      $('#mg-seq').innerHTML = `<div class="mg-done"><b>${st.score} điểm</b><span>đạt chuỗi ${lv} bước</span><em>${lv >= 8 ? 'Xuất sắc' : lv >= 5 ? 'Tốt' : 'Cần luyện thêm'}</em></div>`;
      info.textContent = 'Kết thúc';
      if (st.score > rec.rhythm) { rec.rhythm = st.score; save(); }
      stage.querySelector('.mg-foot').insertAdjacentHTML('afterbegin', `<button class="btn btn-primary" data-mini-again>CHƠI LẠI</button>`);
      stage.querySelector('[data-mini-again]').addEventListener('click', () => start('rhythm'));
      renderMenu();
    };

    stage.querySelectorAll('[data-arrow]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault(); press(b.dataset.arrow);
    }));
    window.addEventListener('keydown', function onKey(e) {
      if (!active() || current !== 'rhythm') { window.removeEventListener('keydown', onKey); return; }
      if (ARROWS.some(a => a.k === e.key)) { e.preventDefault(); press(e.key); }
    });
    paintLives();
    st.seq.push(ARROWS[(Math.random() * 4) | 0].k);
    st.showing = true; paintSeq(true);
    info.textContent = 'Ghi nhớ chuỗi…';
    timer = setTimeout(() => { st.showing = false; paintSeq(false); info.textContent = 'Lặp lại chuỗi (1)'; }, 900);
  }

  // ================= QUIZ =================
  function startQuiz() {
    const els = Object.values(HA.ELEMENTS || {});
    const stage = $('#mini-stage');
    if (!els.length) { stage.innerHTML = '<p class="note">Thiếu dữ liệu nguyên tố.</p>'; return; }
    const st = { q: 0, score: 0, total: 10, locked: false };
    const makeQ = () => {
      const ans = els[(Math.random() * els.length) | 0];
      const pool = els.filter(e => e.id !== ans.id).sort(() => Math.random() - 0.5).slice(0, 3);
      const opts = [ans].concat(pool).sort(() => Math.random() - 0.5);
      return { ans, opts };
    };
    let q = makeQ();
    const render = () => {
      stage.innerHTML = `
        <div class="mg-head"><b>ĐOÁN NGUYÊN TỐ</b><span id="mg-info">Câu ${st.q + 1}/${st.total}</span><span id="mg-score">${st.score} điểm</span></div>
        <div class="mg-quiz">
          <p class="mg-q">Nguyên tố nào có mô tả: <b>“${q.ans.desc}”</b></p>
          <div class="mg-opts">
            ${q.opts.map(o => `<button class="mg-opt" data-id="${o.id}"><i style="background:${o.color}"></i><b>${o.name}</b><em>${o.title}</em></button>`).join('')}
          </div>
        </div>
        <div class="mg-foot"><button class="btn tiny" data-mini-back>← CHỌN TRÒ KHÁC</button></div>`;
      stage.querySelector('[data-mini-back]').addEventListener('click', stop);
      stage.querySelectorAll('.mg-opt').forEach(b => b.addEventListener('click', () => answer(b.dataset.id, b)));
    };
    const answer = (id, btn) => {
      if (st.locked) return;
      st.locked = true;
      const ok = id === q.ans.id;
      btn.classList.add(ok ? 'right' : 'wrong');
      if (!ok) stage.querySelectorAll('.mg-opt').forEach(b => { if (b.dataset.id === q.ans.id) b.classList.add('right'); });
      if (ok) { st.score += 10; sfx('hit'); } else sfx('block');
      $('#mg-score').textContent = st.score + ' điểm';
      st.q++;
      timer = setTimeout(() => {
        if (!active()) return;
        st.locked = false;
        if (st.q >= st.total) return done();
        q = makeQ(); render();
      }, 780);
    };
    const done = () => {
      if (st.score > rec.quiz) { rec.quiz = st.score; save(); }
      stage.innerHTML = `
        <div class="mg-head"><b>ĐOÁN NGUYÊN TỐ</b><span>Hoàn thành</span><span>${st.score}/100</span></div>
        <div class="mg-quiz"><div class="mg-done"><b>${st.score}/100</b><span>${st.score >= 90 ? 'Bậc thầy nguyên tố' : st.score >= 70 ? 'Hiểu khá rõ' : 'Cần đọc lại mô tả'}</span></div></div>
        <div class="mg-foot">
          <button class="btn btn-primary" data-mini-again>CHƠI LẠI</button>
          <button class="btn tiny" data-mini-back>← CHỌN TRÒ KHÁC</button>
        </div>`;
      stage.querySelector('[data-mini-again]').addEventListener('click', () => start('quiz'));
      stage.querySelector('[data-mini-back]').addEventListener('click', stop);
      renderMenu();
    };
    render();
  }

  HA.Minigames = { open, close, get current() { return current; }, get records() { return Object.assign({}, rec); } };
})();
