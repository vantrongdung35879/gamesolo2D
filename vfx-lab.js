/* Hustle Arena — VFX Lab (preview/debug)
 * Mở từ nút "VFX Lab" trong Training. Không ảnh hưởng trận đang chạy,
 * chỉ có một RAF và tự dừng khi đóng modal.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};
  let modal = null, raf = null, fx = null, frame = null, img = null, off = null, last = 0;

  function ensure() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'modal-vfxlab';
    modal.innerHTML = `
      <div class="modal-card wide">
        <h2>KHO HIỆU ỨNG · VFX LAB</h2>
        <p class="note">Preview Pixelfx đã đăng ký trong bundle. Chỉ để kiểm tra ID, scale, hướng và thời lượng — không làm thay đổi trận đấu.</p>
        <div class="vlab-row">
          <select id="vlab-id" class="online-input"></select>
          <select id="vlab-bg" class="online-input">
            <option value="dark">Nền tối</option><option value="light">Nền sáng</option>
          </select>
        </div>
        <div class="vlab-row">
          <label>Scale <input type="range" id="vlab-scale" min="0.5" max="3" step="0.1" value="1.4"></label>
          <label>Lật <input type="checkbox" id="vlab-flip"></label>
          <label>Anchor <input type="checkbox" id="vlab-anchor" checked></label>
        </div>
        <canvas id="vlab-canvas" style="width:100%;max-width:560px;height:280px;display:block;margin:10px auto;border:1px solid var(--line);image-rendering:pixelated"></canvas>
        <p class="note" id="vlab-info">—</p>
        <div class="modal-actions">
          <button class="btn btn-primary" data-vlab="play">PLAY</button>
          <button class="btn" data-vlab="stop">STOP</button>
          <button class="btn" data-vlab="close">ĐÓNG</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => {
      const b = e.target.closest('[data-vlab]');
      if (!b) return;
      if (b.dataset.vlab === 'play') play();
      else if (b.dataset.vlab === 'stop') stop();
      else close();
    });
    return modal;
  }

  function populate() {
    const sel = document.getElementById('vlab-id');
    const ids = HA.PFX && HA.PFX.ids ? HA.PFX.ids() : [];
    sel.innerHTML = ids.map(id => `<option value="${id}">${id}</option>`).join('');
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null; fx = null;
  }

  function play() {
    if (!HA.PFX || !HA.PFX.ready || !HA.PixelFX) return;
    stop();
    const id = document.getElementById('vlab-id').value;
    const mod = HA.PixelFX.registry[id];
    if (!mod) return;
    const meta = mod.meta;
    const W = 560, H = 280;
    const cv = document.getElementById('vlab-canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    if (!off) { off = document.createElement('canvas'); off.width = meta.size[0]; off.height = meta.size[1]; }
    else { off.width = meta.size[0]; off.height = meta.size[1]; }
    const oc = off.getContext('2d');
    frame = HA.PixelFX.createFrame(meta.size[0], meta.size[1]);
    img = oc.createImageData(meta.size[0], meta.size[1]);
    const flip = document.getElementById('vlab-flip').checked;
    fx = HA.PixelFX.createFx(mod, {
      x: meta.origin[0], y: meta.origin[1], flip,
      seed: (Math.random() * 9999) | 0, light: 1
    });
    document.getElementById('vlab-info').textContent =
      `${id} · ${meta.name || ''} · ${meta.size.join('×')} · ${meta.duration}s · ${meta.loop ? 'loop' : 'one-shot'} · nguồn: Pixelfx`;
    last = performance.now();
    const loop = ts => {
      if (!modal || !modal.classList.contains('show') || !fx) return;
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      fx.update(dt);
      if (fx.done()) { raf = null; return; }
      const bg = document.getElementById('vlab-bg').value === 'light' ? '#d8dee8' : '#0a0f18';
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      HA.PixelFX.clearFrame(frame);
      fx.draw(frame, 'back');
      fx.draw(frame, 'front');
      HA.PixelFX.composite(frame, img.data, null);
      oc.putImageData(img, 0, 0);
      const s = +document.getElementById('vlab-scale').value || 1;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, W / 2 - off.width * s / 2, H * 0.62 - off.height * s / 2, off.width * s, off.height * s);
      if (document.getElementById('vlab-anchor').checked) {
        ctx.strokeStyle = '#ff5c7a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(W / 2 - 10, H * 0.62); ctx.lineTo(W / 2 + 10, H * 0.62);
        ctx.moveTo(W / 2, H * 0.62 - 10); ctx.lineTo(W / 2, H * 0.62 + 10); ctx.stroke();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  function open() {
    const m = ensure();
    if (!HA.PFX || !HA.PFX.ready || !HA.PixelFX) {
      document.getElementById('vlab-info').textContent = 'Bundle Pixelfx không sẵn sàng — chạy npm run build:pfx.';
    }
    populate();
    m.classList.add('show');
  }
  function close() { stop(); if (modal) modal.classList.remove('show'); }

  HA.VFXLab = { open, close, play, stop };
})();
