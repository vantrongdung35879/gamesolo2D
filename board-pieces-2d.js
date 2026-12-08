/* Hustle Arena — board-pieces-2d.js
 * Bộ quân cờ 2D vẽ bằng Canvas 2D thuần: minh hoạ vector nhiều lớp, có đế,
 * ánh sáng, viền kim loại và phù hiệu riêng cho từng loại quân.
 * Mỗi quân được pre-render một lần vào canvas offscreen theo (game, kind, side, px)
 * rồi blit bằng drawImage → 48+ lần vẽ/giây vẫn nhẹ.
 * Không phụ thuộc DOM ngoài canvas; không dùng ảnh/CDN.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};

  const GLYPH = {
    r: { k: '帥', a: '士', e: '象', h: '馬', r: '車', c: '炮', p: '兵' },
    b: { k: '将', a: '仕', e: '相', h: '傌', r: '俥', c: '砲', p: '卒' }
  };

  // Bảng màu bám đúng token của dự án, không thêm palette lạ.
  const PAL = {
    xiangqi: {
      r: { ring: '#e8c27a', ring2: '#8a5a1e', face: '#f4e6c9', face2: '#d9c19b', ink: '#a51f34', soft: 'rgba(165,31,52,.16)', shadow: 'rgba(70,8,16,.50)' },
      b: { ring: '#b9c6d4', ring2: '#46566c', face: '#1b2433', face2: '#0c1320', ink: '#dce9ff', soft: 'rgba(220,233,255,.14)', shadow: 'rgba(0,0,0,.55)' }
    },
    chess: {
      w: { body: '#eef4ff', body2: '#b3c6dc', deep: '#8fa6c0', trim: '#d9b45e', trim2: '#8a6a20', ink: '#26303f', shadow: 'rgba(24,44,74,.42)' },
      b: { body: '#48566d', body2: '#232d3e', deep: '#121926', trim: '#d8a45f', trim2: '#8a5a28', ink: '#e6efff', shadow: 'rgba(0,0,0,.55)' }
    },
    othello: {
      w: { face: '#f2f7ff', face2: '#b7c9df', rim: '#8fa6c0', edge: '#dbe8fa', shadow: 'rgba(20,40,70,.40)' },
      b: { face: '#232c3b', face2: '#0a0f18', rim: '#5f7186', edge: '#9fb3c9', shadow: 'rgba(0,0,0,.55)' }
    }
  };

  const cache = new Map();
  const MAX_CACHE = 180;

  function dprNow() { return Math.min(2, window.devicePixelRatio || 1); }

  function sprite(game, kind, side, px) {
    const key = game + ':' + kind + ':' + side + ':' + px;
    let c = cache.get(key);
    if (c) return c;
    if (cache.size > MAX_CACHE) cache.clear();
    c = document.createElement('canvas');
    c.width = px; c.height = px;
    const g = c.getContext('2d');
    g.translate(px / 2, px / 2);
    const r = px / 2 / 1.12;
    if (game === 'xiangqi') xqDisc(g, r, kind, side);
    else if (game === 'chess') chessPiece(g, r, kind, side);
    else othelloDisc(g, r, side);
    cache.set(key, c);
    return c;
  }

  function draw(ctx, game, kind, side, cx, cy, r, opts) {
    if (!ctx || r <= 0) return;
    opts = opts || {};
    const px = Math.max(16, Math.ceil(r * 2.24 * dprNow()));
    const sp = sprite(game, kind, side, px);
    const span = r * 2.24;
    ctx.save();
    ctx.translate(cx, cy);
    if (opts.rotate) ctx.rotate(opts.rotate);
    const s = opts.scale === undefined ? 1 : opts.scale;
    const sy = opts.sy === undefined ? 1 : opts.sy;
    ctx.scale(s, s * sy);
    if (opts.alpha !== undefined) ctx.globalAlpha = Math.max(0, Math.min(1, opts.alpha));
    ctx.drawImage(sp, -span / 2, -span / 2, span, span);
    ctx.restore();
  }

  // ===================== CỜ TƯỚNG =====================
  function xqDisc(ctx, r, kind, side) {
    const P = PAL.xiangqi[side];
    // bóng đổ dưới đế
    ctx.save();
    ctx.fillStyle = P.shadow;
    ctx.beginPath(); ctx.ellipse(0, r * 0.34, r * 0.98, r * 0.34, 0, 0, 6.2832); ctx.fill();
    ctx.restore();

    // vành kim loại
    const ring = ctx.createLinearGradient(-r, -r, r, r);
    ring.addColorStop(0, P.ring);
    ring.addColorStop(0.42, P.ring2);
    ring.addColorStop(0.68, P.ring);
    ring.addColorStop(1, P.ring2);
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();

    // vát sáng trên
    ctx.strokeStyle = 'rgba(255,255,255,.30)';
    ctx.lineWidth = r * 0.055;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.95, Math.PI * 1.04, Math.PI * 1.74); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.28)';
    ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.95, Math.PI * 0.06, Math.PI * 0.72); ctx.stroke();

    // mặt quân
    const face = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.08, 0, 0, r * 0.88);
    face.addColorStop(0, P.face);
    face.addColorStop(1, P.face2);
    ctx.fillStyle = face;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, 6.2832); ctx.fill();

    // vòng trong + phù hiệu chìm
    ctx.strokeStyle = P.ring;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = r * 0.032;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.785, 0, 6.2832); ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.globalAlpha = 0.16;
    emblem(ctx, kind, r * 1.02, P.ink);
    ctx.restore();

    // chữ Hán đúng loại quân
    ctx.fillStyle = P.ink;
    ctx.font = '700 ' + Math.round(r * 0.90) + 'px "Microsoft YaHei","SimSun","Noto Serif SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(GLYPH[side][kind], 0, r * 0.055);

    // chấm phe ở vành dưới
    ctx.fillStyle = P.ring;
    ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(0, r * 0.70, r * 0.045, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Phù hiệu chìm: mỗi loại quân một hình khác nhau, chỉ để tạo chất liệu.
  function emblem(ctx, kind, r, col) {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = Math.max(1, r * 0.055);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const u = r * 0.5;
    if (kind === 'k') {
      // mũ chiến tướng
      ctx.beginPath(); ctx.arc(0, u * 0.15, u * 0.62, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-u * 0.62, u * 0.15); ctx.lineTo(-u * 0.78, u * 0.62); ctx.moveTo(u * 0.62, u * 0.15); ctx.lineTo(u * 0.78, u * 0.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -u * 0.48); ctx.lineTo(0, -u * 0.92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-u * 0.22, -u * 0.74); ctx.lineTo(u * 0.22, -u * 0.74); ctx.stroke();
    } else if (kind === 'a') {
      // quạt
      ctx.beginPath(); ctx.arc(0, u * 0.55, u * 0.82, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * 1.2 + i * Math.PI * 0.2;
        ctx.beginPath(); ctx.moveTo(0, u * 0.55); ctx.lineTo(Math.cos(a) * u * 0.82, u * 0.55 + Math.sin(a) * u * 0.82); ctx.stroke();
      }
    } else if (kind === 'e') {
      // voi: đầu + vòi + ngà
      ctx.beginPath(); ctx.arc(-u * 0.08, -u * 0.12, u * 0.42, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 0.10, u * 0.18); ctx.quadraticCurveTo(u * 0.52, u * 0.50, u * 0.20, u * 0.82); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-u * 0.34, u * 0.20); ctx.lineTo(-u * 0.58, u * 0.52); ctx.stroke();
    } else if (kind === 'h') {
      // đầu ngựa
      ctx.beginPath();
      ctx.moveTo(-u * 0.55, u * 0.62);
      ctx.lineTo(-u * 0.38, -u * 0.10);
      ctx.quadraticCurveTo(-u * 0.30, -u * 0.62, u * 0.20, -u * 0.52);
      ctx.lineTo(u * 0.58, -u * 0.20);
      ctx.lineTo(u * 0.30, -u * 0.02);
      ctx.lineTo(u * 0.10, u * 0.30);
      ctx.lineTo(u * 0.20, u * 0.62);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 0.20, -u * 0.52); ctx.lineTo(u * 0.10, -u * 0.86); ctx.stroke();
    } else if (kind === 'r') {
      // bánh xe
      ctx.beginPath(); ctx.arc(0, 0, u * 0.62, 0, 6.2832); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * u * 0.62, Math.sin(a) * u * 0.62); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, u * 0.14, 0, 6.2832); ctx.fill();
    } else if (kind === 'c') {
      // nòng pháo + bánh
      ctx.beginPath(); ctx.moveTo(-u * 0.70, -u * 0.22); ctx.lineTo(u * 0.62, -u * 0.50); ctx.lineTo(u * 0.70, -u * 0.26); ctx.lineTo(-u * 0.62, u * 0.02); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-u * 0.18, u * 0.46, u * 0.30, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.arc(-u * 0.18, u * 0.46, u * 0.08, 0, 6.2832); ctx.fill();
    } else {
      // tốt: giáo + khiên
      ctx.beginPath(); ctx.moveTo(-u * 0.55, u * 0.70); ctx.lineTo(u * 0.45, -u * 0.72); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 0.45, -u * 0.72); ctx.lineTo(u * 0.16, -u * 0.66); ctx.lineTo(u * 0.38, -u * 0.40); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(-u * 0.28, -u * 0.02, u * 0.30, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  }

  // ===================== CỜ VUA =====================
  function chessBase(ctx, r, P) {
    ctx.fillStyle = P.shadow;
    ctx.beginPath(); ctx.ellipse(0, r * 0.60, r * 0.70, r * 0.19, 0, 0, 6.2832); ctx.fill();

    const g = ctx.createLinearGradient(-r * 0.66, 0, r * 0.66, 0);
    g.addColorStop(0, P.body2); g.addColorStop(0.38, P.body); g.addColorStop(1, P.body2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, r * 0.50, r * 0.62, r * 0.155, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, r * 0.43, r * 0.55, r * 0.135, 0, 0, 6.2832); ctx.fill();

    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.038;
    ctx.beginPath(); ctx.ellipse(0, r * 0.43, r * 0.55, r * 0.135, 0, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = r * 0.025;
    ctx.beginPath(); ctx.ellipse(0, r * 0.50, r * 0.60, r * 0.15, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  }

  function bodyGrad(ctx, r, P, x0, x1) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, P.body2);
    g.addColorStop(0.35, P.body);
    g.addColorStop(0.62, P.body);
    g.addColorStop(1, P.body2);
    return g;
  }

  function head(ctx, r, P, cy, rad) {
    const g = ctx.createRadialGradient(-rad * 0.35, cy - rad * 0.35, rad * 0.1, 0, cy, rad);
    g.addColorStop(0, P.body);
    g.addColorStop(1, P.body2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, cy, rad, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.018;
    ctx.beginPath(); ctx.arc(0, cy, rad, 0, 6.2832); ctx.stroke();
  }

  function chessPiece(ctx, r, kind, side) {
    const P = PAL.chess[side];
    chessBase(ctx, r, P);
    // kéo thân quân cao hơn để silhouette đọc rõ ở ô cờ nhỏ
    ctx.save();
    ctx.translate(0, r * 0.06);
    ctx.scale(1.06, 1.16);
    ctx.translate(0, -r * 0.06);
    if (kind === 'p') pawn(ctx, r, P);
    else if (kind === 'r') rook(ctx, r, P);
    else if (kind === 'n') knight(ctx, r, P);
    else if (kind === 'b') bishop(ctx, r, P);
    else if (kind === 'q') queen(ctx, r, P);
    else king(ctx, r, P);
    ctx.restore();
  }

  function pawn(ctx, r, P) {
    ctx.fillStyle = bodyGrad(ctx, r, P, -r * 0.28, r * 0.28);
    ctx.beginPath();
    ctx.moveTo(-r * 0.27, r * 0.42);
    ctx.quadraticCurveTo(-r * 0.20, r * 0.10, -r * 0.15, -r * 0.02);
    ctx.lineTo(r * 0.15, -r * 0.02);
    ctx.quadraticCurveTo(r * 0.20, r * 0.10, r * 0.27, r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.016; ctx.stroke();

    ctx.fillStyle = P.trim;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.03, r * 0.18, r * 0.05, 0, 0, 6.2832); ctx.fill();

    head(ctx, r, P, -r * 0.20, r * 0.145);
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.030;
    ctx.beginPath(); ctx.arc(0, -r * 0.20, r * 0.175, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();

    // dải sáng trái
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = r * 0.022;
    ctx.beginPath(); ctx.moveTo(-r * 0.18, r * 0.34); ctx.lineTo(-r * 0.10, r * 0.02); ctx.stroke();
  }

  function rook(ctx, r, P) {
    ctx.fillStyle = bodyGrad(ctx, r, P, -r * 0.34, r * 0.34);
    ctx.beginPath();
    ctx.moveTo(-r * 0.30, r * 0.42);
    ctx.lineTo(-r * 0.26, -r * 0.28);
    ctx.lineTo(r * 0.26, -r * 0.28);
    ctx.lineTo(r * 0.30, r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.016; ctx.stroke();

    // thân tháp: vân đá
    ctx.strokeStyle = P.deep; ctx.globalAlpha = 0.35; ctx.lineWidth = r * 0.012;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(-r * 0.27, r * 0.42 - i * r * 0.17); ctx.lineTo(r * 0.27, r * 0.42 - i * r * 0.17); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // cửa sổ vòm
    ctx.fillStyle = P.deep;
    ctx.beginPath();
    ctx.moveTo(-r * 0.09, r * 0.28);
    ctx.lineTo(-r * 0.09, r * 0.02);
    ctx.arc(0, r * 0.02, r * 0.09, Math.PI, 0);
    ctx.lineTo(r * 0.09, r * 0.28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.014; ctx.stroke();

    // sân thượng + lỗ châu mai
    ctx.fillStyle = P.body;
    ctx.fillRect(-r * 0.34, -r * 0.36, r * 0.68, r * 0.10);
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.014; ctx.strokeRect(-r * 0.34, -r * 0.36, r * 0.68, r * 0.10);
    ctx.fillStyle = P.body;
    for (const x of [-0.28, -0.09, 0.10, 0.29]) {
      ctx.fillRect(x * r - r * 0.055, -r * 0.50, r * 0.11, r * 0.15);
      ctx.strokeStyle = P.trim2; ctx.strokeRect(x * r - r * 0.055, -r * 0.50, r * 0.11, r * 0.15);
    }
    // dải trim
    ctx.fillStyle = P.trim;
    ctx.fillRect(-r * 0.31, -r * 0.24, r * 0.62, r * 0.035);
    ctx.fillRect(-r * 0.32, r * 0.36, r * 0.64, r * 0.035);
  }

  function knight(ctx, r, P) {
    // cổ + đầu ngựa
    const g = bodyGrad(ctx, r, P, -r * 0.42, r * 0.42);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.24, r * 0.42);
    ctx.quadraticCurveTo(-r * 0.30, r * 0.02, -r * 0.16, -r * 0.16);
    ctx.quadraticCurveTo(-r * 0.34, -r * 0.34, -r * 0.24, -r * 0.52);
    ctx.lineTo(-r * 0.04, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.22, -r * 0.50, r * 0.34, -r * 0.34);
    ctx.lineTo(r * 0.16, -r * 0.24);
    ctx.lineTo(r * 0.28, -r * 0.10);
    ctx.quadraticCurveTo(r * 0.34, r * 0.18, r * 0.24, r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.016; ctx.stroke();

    // bờm
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.045; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, -r * 0.44);
    ctx.quadraticCurveTo(-r * 0.14, -r * 0.28, -r * 0.22, -r * 0.10);
    ctx.quadraticCurveTo(-r * 0.12, r * 0.06, -r * 0.20, r * 0.22);
    ctx.stroke();

    // tai
    ctx.fillStyle = P.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, -r * 0.48); ctx.lineTo(-r * 0.06, -r * 0.62); ctx.lineTo(-r * 0.01, -r * 0.45); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.012; ctx.stroke();

    // mắt + lỗ mũi
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.arc(r * 0.12, -r * 0.33, r * 0.030, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.27, -r * 0.33, r * 0.020, 0, 6.2832); ctx.fill();

    // dây cương
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.018;
    ctx.beginPath(); ctx.moveTo(r * 0.16, -r * 0.24); ctx.quadraticCurveTo(r * 0.02, -r * 0.02, r * 0.18, r * 0.10); ctx.stroke();

    // giáp ngực
    ctx.fillStyle = P.trim;
    ctx.beginPath(); ctx.ellipse(r * 0.06, r * 0.24, r * 0.16, r * 0.10, -0.25, 0, 6.2832); ctx.fill();
  }

  function bishop(ctx, r, P) {
    // áo choàng
    ctx.fillStyle = bodyGrad(ctx, r, P, -r * 0.34, r * 0.34);
    ctx.beginPath();
    ctx.moveTo(-r * 0.30, r * 0.42);
    ctx.quadraticCurveTo(-r * 0.24, r * 0.10, -r * 0.14, r * 0.02);
    ctx.lineTo(r * 0.14, r * 0.02);
    ctx.quadraticCurveTo(r * 0.24, r * 0.10, r * 0.30, r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.016; ctx.stroke();

    // dải chéo
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.035;
    ctx.beginPath(); ctx.moveTo(-r * 0.20, r * 0.10); ctx.lineTo(r * 0.18, r * 0.34); ctx.stroke();

    // mitre
    const mg = bodyGrad(ctx, r, P, -r * 0.20, r * 0.20);
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(-r * 0.17, -r * 0.08);
    ctx.quadraticCurveTo(-r * 0.16, -r * 0.46, 0, -r * 0.58);
    ctx.quadraticCurveTo(r * 0.16, -r * 0.46, r * 0.17, -r * 0.08);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.016; ctx.stroke();

    // rãnh mitre
    ctx.strokeStyle = P.deep; ctx.lineWidth = r * 0.022;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.52); ctx.lineTo(0, -r * 0.16); ctx.stroke();

    // thánh giá
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.030;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.62); ctx.lineTo(0, -r * 0.72); ctx.moveTo(-r * 0.06, -r * 0.67); ctx.lineTo(r * 0.06, -r * 0.67); ctx.stroke();

    // quyền trượng
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.030;
    ctx.beginPath(); ctx.moveTo(-r * 0.28, r * 0.30); ctx.lineTo(-r * 0.30, -r * 0.36); ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 0.30, -r * 0.40, r * 0.06, Math.PI * 0.2, Math.PI * 1.6); ctx.stroke();
  }

  function queen(ctx, r, P) {
    // váy nhiều lớp
    ctx.fillStyle = bodyGrad(ctx, r, P, -r * 0.38, r * 0.38);
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, r * 0.42);
    ctx.quadraticCurveTo(-r * 0.26, r * 0.18, -r * 0.13, r * 0.04);
    ctx.lineTo(r * 0.13, r * 0.04);
    ctx.quadraticCurveTo(r * 0.26, r * 0.18, r * 0.36, r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.016; ctx.stroke();

    // nếp váy
    ctx.strokeStyle = P.deep; ctx.globalAlpha = 0.35; ctx.lineWidth = r * 0.014;
    for (const x of [-0.18, 0, 0.18]) {
      ctx.beginPath(); ctx.moveTo(x * r, r * 0.08); ctx.lineTo(x * r * 1.5, r * 0.40); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // thân trên
    ctx.fillStyle = bodyGrad(ctx, r, P, -r * 0.16, r * 0.16);
    ctx.beginPath();
    ctx.moveTo(-r * 0.14, r * 0.06); ctx.lineTo(-r * 0.12, -r * 0.14);
    ctx.lineTo(r * 0.12, -r * 0.14); ctx.lineTo(r * 0.14, r * 0.06);
    ctx.closePath(); ctx.fill();

    // vai + tay
    ctx.fillStyle = P.body;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * r * 0.16, -r * 0.12, r * 0.07, r * 0.05, 0, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.012; ctx.stroke();
    }
    // quyền trượng
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.026;
    ctx.beginPath(); ctx.moveTo(r * 0.24, r * 0.16); ctx.lineTo(r * 0.30, -r * 0.40); ctx.stroke();
    ctx.fillStyle = P.trim; ctx.beginPath(); ctx.arc(r * 0.30, -r * 0.44, r * 0.055, 0, 6.2832); ctx.fill();

    // đầu + tóc
    head(ctx, r, P, -r * 0.26, r * 0.115);
    ctx.fillStyle = P.body2;
    ctx.beginPath(); ctx.arc(0, -r * 0.27, r * 0.145, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();

    // vương miện 5 điểm
    ctx.fillStyle = P.trim;
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 0.38);
    for (let i = 0; i <= 4; i++) {
      const x = -r * 0.15 + i * r * 0.075;
      ctx.lineTo(x, -r * 0.52);
      ctx.lineTo(x + r * 0.0375, -r * 0.38);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.012; ctx.stroke();
    ctx.fillStyle = P.trim;
    ctx.beginPath(); ctx.arc(0, -r * 0.55, r * 0.035, 0, 6.2832); ctx.fill();

    // dải cổ
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.022;
    ctx.beginPath(); ctx.moveTo(-r * 0.12, -r * 0.15); ctx.quadraticCurveTo(0, -r * 0.10, r * 0.12, -r * 0.15); ctx.stroke();
  }

  function king(ctx, r, P) {
    // áo choàng sau
    ctx.fillStyle = P.body2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.30, -r * 0.12);
    ctx.quadraticCurveTo(-r * 0.48, r * 0.18, -r * 0.40, r * 0.42);
    ctx.lineTo(r * 0.40, r * 0.42);
    ctx.quadraticCurveTo(r * 0.48, r * 0.18, r * 0.30, -r * 0.12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.014; ctx.stroke();

    // thân giáp
    ctx.fillStyle = bodyGrad(ctx, r, P, -r * 0.32, r * 0.32);
    ctx.beginPath();
    ctx.moveTo(-r * 0.30, r * 0.42);
    ctx.quadraticCurveTo(-r * 0.26, r * 0.08, -r * 0.18, -r * 0.10);
    ctx.lineTo(r * 0.18, -r * 0.10);
    ctx.quadraticCurveTo(r * 0.26, r * 0.08, r * 0.30, r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.016; ctx.stroke();

    // giáp ngực
    ctx.fillStyle = P.trim;
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 0.06);
    ctx.lineTo(0, -r * 0.12);
    ctx.lineTo(r * 0.15, -r * 0.06);
    ctx.lineTo(r * 0.10, r * 0.16);
    ctx.lineTo(0, r * 0.24);
    ctx.lineTo(-r * 0.10, r * 0.16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.012; ctx.stroke();

    // đai lưng
    ctx.fillStyle = P.trim2;
    ctx.fillRect(-r * 0.27, r * 0.24, r * 0.54, r * 0.045);

    // vai giáp
    ctx.fillStyle = P.body;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * r * 0.25, -r * 0.09, r * 0.10, r * 0.065, s * 0.35, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.018; ctx.stroke();
    }

    // đầu + râu
    head(ctx, r, P, -r * 0.25, r * 0.115);
    ctx.fillStyle = P.body2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.09, -r * 0.18);
    ctx.quadraticCurveTo(0, -r * 0.02, r * 0.09, -r * 0.18);
    ctx.quadraticCurveTo(0, -r * 0.10, -r * 0.09, -r * 0.18);
    ctx.fill();

    // vương miện + thánh giá
    ctx.fillStyle = P.trim;
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 0.37);
    ctx.lineTo(-r * 0.13, -r * 0.46);
    ctx.lineTo(-r * 0.05, -r * 0.40);
    ctx.lineTo(0, -r * 0.50);
    ctx.lineTo(r * 0.05, -r * 0.40);
    ctx.lineTo(r * 0.13, -r * 0.46);
    ctx.lineTo(r * 0.15, -r * 0.37);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.012; ctx.stroke();
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.028;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.52); ctx.lineTo(0, -r * 0.64); ctx.moveTo(-r * 0.05, -r * 0.58); ctx.lineTo(r * 0.05, -r * 0.58); ctx.stroke();

    // kiếm chỉ huy
    ctx.strokeStyle = P.trim; ctx.lineWidth = r * 0.026;
    ctx.beginPath(); ctx.moveTo(r * 0.30, r * 0.30); ctx.lineTo(r * 0.40, -r * 0.30); ctx.stroke();
    ctx.strokeStyle = P.trim2; ctx.lineWidth = r * 0.040;
    ctx.beginPath(); ctx.moveTo(r * 0.33, -r * 0.16); ctx.lineTo(r * 0.44, -r * 0.20); ctx.stroke();

    // dải sáng trái
    ctx.strokeStyle = 'rgba(255,255,255,.24)'; ctx.lineWidth = r * 0.022;
    ctx.beginPath(); ctx.moveTo(-r * 0.22, r * 0.32); ctx.lineTo(-r * 0.14, -r * 0.02); ctx.stroke();
  }

  // ===================== CỜ LẬT =====================
  function othelloDisc(ctx, r, side) {
    const P = PAL.othello[side];
    ctx.fillStyle = P.shadow;
    ctx.beginPath(); ctx.ellipse(0, r * 0.30, r * 0.92, r * 0.30, 0, 0, 6.2832); ctx.fill();

    // vành
    ctx.fillStyle = P.rim;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = P.edge; ctx.lineWidth = r * 0.045;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.90, 0, 6.2832); ctx.stroke();

    // mặt đĩa
    const g = ctx.createRadialGradient(-r * 0.30, -r * 0.34, r * 0.08, 0, 0, r * 0.84);
    g.addColorStop(0, P.face);
    g.addColorStop(1, P.face2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, 6.2832); ctx.fill();

    // vát cạnh
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = r * 0.035;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.80, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.30)'; ctx.lineWidth = r * 0.030;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.80, Math.PI * 0.10, Math.PI * 0.70); ctx.stroke();

    // lõm giữa
    ctx.fillStyle = side === 'w' ? 'rgba(120,150,190,.22)' : 'rgba(255,255,255,.06)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, 6.2832); ctx.fill();
  }

  HA.BoardPieces2D = {
    draw,
    invalidate() { cache.clear(); },
    _cacheSize() { return cache.size; }
  };
})();
