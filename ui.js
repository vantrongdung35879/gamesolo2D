/* Hustle Arena — ui.js
 * Quản lý modal dùng chung:
 *  - Nút X góc trên phải, luôn dính trên cùng khi nội dung cuộn.
 *  - Bấm nền để đóng, bấm trong khung không đóng.
 *  - Escape đóng modal trên cùng; Tab/Shift+Tab giữ focus trong modal đó.
 *  - Nhớ phần tử mở modal và trả focus khi đóng; modal chồng nhau đúng thứ tự.
 *  - Khoá cuộn nền, không click xuyên xuống giao diện phía sau.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const stack = [];
  const focusOrigin = new WeakMap();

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

  function activate(modal) {
    if (focusOrigin.has(modal)) return;
    focusOrigin.set(modal, document.activeElement);
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    const x = modal.querySelector('.modal-x');
    const card = modal.querySelector('.modal-card');
    const target = x || card;
    if (target) {
      if (target.tabIndex < 0) target.tabIndex = x ? 0 : -1;
      setTimeout(() => { if (modal.classList.contains('show')) target.focus({ preventScroll: true }); }, 0);
    }
  }

  function deactivate(modal) {
    if (!focusOrigin.has(modal)) return;
    const prev = focusOrigin.get(modal);
    focusOrigin.delete(modal);
    if (prev && document.contains(prev) && typeof prev.focus === 'function') {
      setTimeout(() => prev.focus({ preventScroll: true }), 0);
    }
  }

  function sync() {
    const open = $$('.modal.show');
    for (const m of open) if (!stack.includes(m)) { setup(m); stack.push(m); activate(m); }
    for (let i = stack.length - 1; i >= 0; i--) {
      if (!stack[i].classList.contains('show')) { deactivate(stack[i]); stack.splice(i, 1); }
    }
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

  function trapTab(e) {
    if (!stack.length) return;
    const top = stack[stack.length - 1];
    const sel = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    const list = $$(sel, top).filter(el => el.offsetParent !== null || el === document.activeElement);
    if (!list.length) {
      e.preventDefault();
      const x = top.querySelector('.modal-x');
      if (x) x.focus();
      return;
    }
    const first = list[0], last = list[list.length - 1];
    if (!top.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    e.stopPropagation();
  }

  function bind() {
    $$('.modal').forEach(setup);
    const mo = new MutationObserver(() => sync());
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    sync();

    window.addEventListener('keydown', e => {
      if (e.key === 'Tab') { trapTab(e); return; }
      if (e.key !== 'Escape') return;
      if (closeTop()) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  HA.UI = { close, closeTop, closeAll, get openCount() { return stack.length; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
