/* Hustle Arena — ui.js
 * Quản lý modal dùng chung:
 *  - Nút X góc trên phải, luôn dính trên cùng khi nội dung cuộn.
 *  - Bấm nền để đóng, bấm trong khung không đóng.
 *  - Escape đóng modal trên cùng; modal chồng nhau đóng đúng thứ tự.
 *  - Khoá cuộn nền, không click xuyên xuống giao diện phía sau.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const stack = [];

  function setup(modal) {
    if (!modal || modal.dataset.uiReady === '1') return;
    modal.dataset.uiReady = '1';
    const card = modal.querySelector('.modal-card');
    if (!card) return;
    if (!card.querySelector('.modal-head')) {
      const head = document.createElement('div');
      head.className = 'modal-head';
      const h2 = card.querySelector('h2');
      if (h2) { card.insertBefore(head, h2); head.appendChild(h2); }
      else card.insertBefore(head, card.firstChild);
      head.insertAdjacentHTML('beforeend', '<button class="modal-x" type="button" aria-label="Đóng">✕</button>');
    }
    const x = card.querySelector('.modal-x');
    if (x) x.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); close(modal); });
    modal.addEventListener('click', e => {
      if (e.target === modal) { e.preventDefault(); e.stopPropagation(); close(modal); }
    });
  }

  function sync() {
    const open = $$('.modal.show');
    for (const m of open) if (!stack.includes(m)) { setup(m); stack.push(m); }
    for (let i = stack.length - 1; i >= 0; i--) if (!stack[i].classList.contains('show')) stack.splice(i, 1);
    document.body.classList.toggle('modal-open', stack.length > 0);
  }

  function close(modal) {
    if (!modal) return;
    const panel = modal.id === 'online-panel';
    modal.classList.remove('show');
    if (panel) document.body.classList.remove('modal-open');
    sync();
    HA.Audio && HA.Audio.sfx('ui');
  }
  function closeTop() {
    if (!stack.length) return false;
    close(stack[stack.length - 1]);
    return true;
  }
  function closeAll() { while (stack.length) close(stack[stack.length - 1]); }

  function bind() {
    $$('.modal').forEach(setup);
    const mo = new MutationObserver(() => sync());
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    sync();

    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (closeTop()) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  HA.UI = { close, closeTop, closeAll, get openCount() { return stack.length; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
