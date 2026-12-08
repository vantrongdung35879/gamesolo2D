/* Hustle Arena — board3d.js
 * Renderer 3D thật bằng WebGL cho 3 bàn cờ. Không CDN, không asset ngoài:
 * toàn bộ mesh được sinh bằng primitive (box/cylinder/sphere/lathe) lúc chạy.
 * - Mỗi loại quân có silhouette riêng (Tướng/Sĩ/Tượng/Mã/Xe/Pháo/Tốt, Vua/Hậu/Xe/Tượng/Mã/Tốt).
 * - Ánh sáng định hướng + specular + bóng đổ hình học chiếu xuống mặt bàn.
 * - Camera orbit (kéo xoay, lăn chuột zoom, pinch trên điện thoại).
 * - Không WebGL → trả về false, UI tự quay về 2D.
 */
(function () {
  'use strict';
  const HA = window.HA = window.HA || {};

  // ================= mat4 =================
  function m4() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far);
    o[11] = -1; o[14] = 2 * far * near / (near - far);
    return o;
  }
  function lookAt(eye, center, up) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const o = new Float32Array(16);
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
    o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
    o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    o[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    o[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    o[15] = 1;
    return o;
  }
  function invert(m) {
    const o = new Float32Array(16);
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return o;
    det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  }
  function trs(x, y, z, ry, s) {
    const m = m4();
    const c = Math.cos(ry || 0), si = Math.sin(ry || 0);
    const k = s === undefined ? 1 : s;
    m[0] = c * k; m[2] = -si * k;
    m[5] = k;
    m[8] = si * k; m[10] = c * k;
    m[12] = x; m[13] = y; m[14] = z;
    return m;
  }

  // ================= geometry =================
  function G() { return { p: [], n: [], c: [] }; }
  function tri(g, a, b, c, col) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const q of [a, b, c]) { g.p.push(q[0], q[1], q[2]); g.n.push(nx, ny, nz); g.c.push(col[0], col[1], col[2]); }
  }
  function quad(g, a, b, c, d, col) { tri(g, a, b, c, col); tri(g, a, c, d, col); }
  function addGeo(dst, src, m) {
    for (let i = 0; i < src.p.length; i += 3) {
      let x = src.p[i], y = src.p[i + 1], z = src.p[i + 2];
      let nx = src.n[i], ny = src.n[i + 1], nz = src.n[i + 2];
      if (m) {
        const tx = m[0] * x + m[4] * y + m[8] * z + m[12];
        const ty = m[1] * x + m[5] * y + m[9] * z + m[13];
        const tz = m[2] * x + m[6] * y + m[10] * z + m[14];
        const ax = m[0] * nx + m[4] * ny + m[8] * nz;
        const ay = m[1] * nx + m[5] * ny + m[9] * nz;
        const az = m[2] * nx + m[6] * ny + m[10] * nz;
        x = tx; y = ty; z = tz;
        const l = Math.hypot(ax, ay, az) || 1;
        nx = ax / l; ny = ay / l; nz = az / l;
      }
      dst.p.push(x, y, z); dst.n.push(nx, ny, nz);
      dst.c.push(src.c[i], src.c[i + 1], src.c[i + 2]);
    }
  }
  function box(g, w, h, d, cx, cy, cz, col) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    quad(g, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    quad(g, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    quad(g, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
    quad(g, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    quad(g, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
    quad(g, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
  }
  function cyl(g, r1, r2, h, cx, cy, cz, seg, col, capT, capB) {
    const y0 = cy - h / 2, y1 = cy + h / 2;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      quad(g, [cx + c0 * r1, y0, cz + s0 * r1], [cx + c1 * r1, y0, cz + s1 * r1],
        [cx + c1 * r2, y1, cz + s1 * r2], [cx + c0 * r2, y1, cz + s0 * r2], col);
      if (capT && r2 > 0.0001) tri(g, [cx, y1, cz], [cx + c0 * r2, y1, cz + s0 * r2], [cx + c1 * r2, y1, cz + s1 * r2], col);
      if (capB && r1 > 0.0001) tri(g, [cx, y0, cz], [cx + c1 * r1, y0, cz + s1 * r1], [cx + c0 * r1, y0, cz + s0 * r1], col);
    }
  }
  function sphere(g, r, cx, cy, cz, seg, rings, col, sy) {
    const k = sy === undefined ? 1 : sy;
    for (let j = 0; j < rings; j++) {
      const p0 = j / rings * Math.PI, p1 = (j + 1) / rings * Math.PI;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
        const P = (p, a) => [cx + r * Math.sin(p) * Math.cos(a), cy + r * k * Math.cos(p), cz + r * Math.sin(p) * Math.sin(a)];
        const A = P(p0, a0), B = P(p0, a1), C = P(p1, a1), D = P(p1, a0);
        if (j === 0) tri(g, A, C, D, col);
        else if (j === rings - 1) tri(g, A, B, C, col);
        else quad(g, A, B, C, D, col);
      }
    }
  }
  function cone(g, r, h, cx, cy, cz, seg, col) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r];
      const p1 = [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r];
      tri(g, p0, p1, [cx, cy + h, cz], col);
      tri(g, [cx, cy, cz], p1, p0, col);
    }
  }
  function lathe(g, profile, seg, col) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      for (let j = 0; j < profile.length - 1; j++) {
        const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
        quad(g, [Math.cos(a0) * r0, y0, Math.sin(a0) * r0], [Math.cos(a1) * r0, y0, Math.sin(a1) * r0],
          [Math.cos(a1) * r1, y1, Math.sin(a1) * r1], [Math.cos(a0) * r1, y1, Math.sin(a0) * r1], col);
      }
    }
  }
  function lineXZ(g, x1, z1, x2, z2, w, y, col) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const t = G();
    box(t, w, 0.012, len, 0, 0, 0, col);
    addGeo(g, t, trs((x1 + x2) / 2, y, (z1 + z2) / 2, ang, 1));
  }
  function ring(g, r, w, y, seg, col) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      quad(g,
        [Math.cos(a0) * (r - w), y, Math.sin(a0) * (r - w)],
        [Math.cos(a0) * (r + w), y, Math.sin(a0) * (r + w)],
        [Math.cos(a1) * (r + w), y, Math.sin(a1) * (r + w)],
        [Math.cos(a1) * (r - w), y, Math.sin(a1) * (r - w)], col);
    }
  }


  // Thanh nối tuỳ ý: dùng để dựng tay/chân có khớp thay vì khối hộp rời rạc.
  function segment(g, a, b, r1, r2, col, seg) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return;
    const t = G();
    cyl(t, r1, r2, len, 0, 0, 0, seg || 8, col, true, true);
    const ny = [dx / len, dy / len, dz / len];
    const up = Math.abs(ny[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    let nx = [up[1] * ny[2] - up[2] * ny[1], up[2] * ny[0] - up[0] * ny[2], up[0] * ny[1] - up[1] * ny[0]];
    const l = Math.hypot(nx[0], nx[1], nx[2]) || 1;
    nx = [nx[0] / l, nx[1] / l, nx[2] / l];
    const nz = [nx[1] * ny[2] - nx[2] * ny[1], nx[2] * ny[0] - nx[0] * ny[2], nx[0] * ny[1] - nx[1] * ny[0]];
    const m = new Float32Array([
      nx[0], nx[1], nx[2], 0,
      ny[0], ny[1], ny[2], 0,
      nz[0], nz[1], nz[2], 0,
      (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1
    ]);
    addGeo(g, t, m);
  }

  // Hình người dùng chung: chân, giày, vai, hai tay có tư thế, cổ, đầu, mặt.
  // Không vẽ đầu nếu o.drawHead === false (quân đã có đầu/米ũ riêng).
  function limbs(g, P, o) {
    const base = o.base || 0.16;
    const head = o.head || 0.72;
    const sx = o.shoulder || 0.12;
    const hr = o.headR || 0.115;
    const dark = P.dark || P.deep || P.body2;
    const skin = P.skin || P.face || P.body;
    for (const s of [-1, 1]) {
      segment(g, [s * 0.07, base + 0.02, 0], [s * 0.075, base + 0.25, 0], 0.042, 0.050, dark, 8);
      box(g, 0.095, 0.055, 0.14, s * 0.075, base + 0.012, 0.035, dark);
    }
    let l, r;
    if (o.pose === 'command') {
      l = [-sx - 0.10, head - 0.30, 0.10]; r = [sx + 0.13, head - 0.02, 0.07];
    } else if (o.pose === 'staff') {
      l = [-sx - 0.08, head - 0.22, 0.12]; r = [sx + 0.06, head - 0.16, -0.09];
    } else if (o.pose === 'sword') {
      l = [-sx - 0.03, head - 0.20, -0.07]; r = [sx + 0.14, head + 0.02, 0.08];
    } else {
      l = [-sx - 0.07, head - 0.22, 0.06]; r = [sx + 0.07, head - 0.22, 0.06];
    }
    sphere(g, 0.070, -sx, head - 0.12, 0, 8, 6, P.trim || dark, 1);
    sphere(g, 0.070, sx, head - 0.12, 0, 8, 6, P.trim || dark, 1);
    segment(g, [-sx, head - 0.12, 0], l, 0.050, 0.036, P.body, 8);
    segment(g, [sx, head - 0.12, 0], r, 0.050, 0.036, P.body, 8);
    sphere(g, 0.034, l[0], l[1], l[2], 8, 6, skin, 1);
    sphere(g, 0.034, r[0], r[1], r[2], 8, 6, skin, 1);
    cyl(g, 0.040, 0.040, 0.055, 0, head - 0.03, 0, 8, skin, true, true);
    if (o.drawHead !== false) sphere(g, hr, 0, head + 0.02, 0, 12, 9, skin, 1.06);
    // lông mày + sống mũi: giúp mặt có hướng, không phải quả cầu trơn
    box(g, hr * 0.82, hr * 0.10, hr * 0.10, 0, head + 0.055, hr * 0.92, dark);
    box(g, hr * 0.13, hr * 0.22, hr * 0.14, 0, head + 0.005, hr * 0.98, skin);
  }

  // Kỵ sĩ nhỏ cưỡi ngựa / voi
  function rider(g, P, y, pose) {
    cyl(g, 0.095, 0.075, 0.22, 0, y + 0.11, 0, 10, P.body, true, true);
    limbs(g, P, { base: y + 0.18, head: y + 0.40, pose: pose || 'sword', headR: 0.072, shoulder: 0.080 });
  }

  // ================= màu =================
  const PAL = {
    xiangqi: {
      r: { body: [0.55, 0.10, 0.14], body2: [0.42, 0.07, 0.10], trim: [0.92, 0.74, 0.40], dark: [0.24, 0.08, 0.09], face: [0.96, 0.88, 0.72], skin: [0.86, 0.66, 0.48], steel: [0.78, 0.80, 0.84] },
      b: { body: [0.13, 0.15, 0.19], body2: [0.09, 0.11, 0.15], trim: [0.72, 0.80, 0.88], dark: [0.05, 0.06, 0.09], face: [0.86, 0.90, 0.95], skin: [0.78, 0.62, 0.48], steel: [0.70, 0.74, 0.80] }
    },
    chess: {
      w: { body: [0.93, 0.89, 0.79], body2: [0.82, 0.77, 0.66], trim: [0.85, 0.66, 0.32], dark: [0.60, 0.55, 0.46], face: [0.97, 0.94, 0.87], skin: [0.9, 0.85, 0.75], steel: [0.85, 0.86, 0.9] },
      b: { body: [0.16, 0.18, 0.23], body2: [0.11, 0.13, 0.17], trim: [0.66, 0.46, 0.26], dark: [0.06, 0.07, 0.10], face: [0.30, 0.33, 0.40], skin: [0.24, 0.26, 0.31], steel: [0.6, 0.64, 0.7] }
    }
  };

  function baseDisc(g, P, r) {
    cyl(g, r, r * 0.96, 0.07, 0, 0.035, 0, 20, P.dark, true, true);
    cyl(g, r * 0.94, r * 0.86, 0.09, 0, 0.11, 0, 20, P.body, true, true);
    ring(g, r * 0.88, 0.028, 0.158, 20, P.trim);
    cyl(g, r * 0.84, r * 0.84, 0.03, 0, 0.17, 0, 20, P.body2, true, true);
  }

  // ---------- CỜ TƯỚNG ----------
  function xqPiece(kind, side) {
    const g = G(), P = PAL.xiangqi[side], R = 0.44;
    baseDisc(g, P, R);
    if (kind === 'k') {
      cyl(g, 0.30, 0.22, 0.44, 0, 0.40, 0, 14, P.body, false, false);
      box(g, 0.48, 0.24, 0.30, 0, 0.62, 0, P.body2);              // giáp ngực
      box(g, 0.52, 0.06, 0.32, 0, 0.74, 0, P.trim);                // đai vai
      box(g, 0.14, 0.12, 0.34, -0.30, 0.70, 0, P.trim);            // vai giáp
      box(g, 0.14, 0.12, 0.34, 0.30, 0.70, 0, P.trim);
      box(g, 0.34, 0.38, 0.06, 0, 0.48, 0.19, P.body2);            // áo bào sau
      cyl(g, 0.15, 0.13, 0.14, 0, 0.86, 0, 12, P.skin, true, false);
      sphere(g, 0.13, 0, 0.94, 0, 12, 8, P.skin, 1);
      cyl(g, 0.19, 0.15, 0.10, 0, 1.03, 0, 14, P.trim, true, true); // mũ
      cyl(g, 0.22, 0.22, 0.03, 0, 0.99, 0, 14, P.trim, true, true); // vành
      box(g, 0.05, 0.18, 0.12, 0, 1.16, 0, P.trim);                // chóp
      box(g, 0.26, 0.03, 0.03, 0, 1.12, 0.02, P.trim);
      limbs(g, P, { base: 0.20, head: 0.88, pose: 'command', headR: 0.13, drawHead: false, shoulder: 0.15 });
      // kiếm chỉ huy
      box(g, 0.05, 0.42, 0.05, 0.34, 0.52, -0.06, P.steel);
      box(g, 0.16, 0.04, 0.05, 0.34, 0.72, -0.06, P.trim);
    } else if (kind === 'a') {
      cyl(g, 0.26, 0.20, 0.46, 0, 0.41, 0, 14, P.body, false, false);
      box(g, 0.38, 0.06, 0.26, 0, 0.52, 0, P.trim);
      box(g, 0.06, 0.34, 0.05, 0, 0.52, 0.16, P.trim);
      cyl(g, 0.14, 0.12, 0.12, 0, 0.78, 0, 12, P.skin, true, false);
      sphere(g, 0.12, 0, 0.86, 0, 12, 8, P.skin, 1);
      cyl(g, 0.17, 0.17, 0.04, 0, 0.94, 0, 14, P.dark, true, true);  // mũ tròn
      cyl(g, 0.14, 0.10, 0.08, 0, 0.99, 0, 14, P.dark, true, true);
      sphere(g, 0.035, 0, 1.04, 0, 8, 6, P.trim, 1);
      limbs(g, P, { base: 0.19, head: 0.80, pose: 'staff', headR: 0.12, drawHead: false, shoulder: 0.12 });
      // thẻ bài / kiếm ngắn
      box(g, 0.04, 0.30, 0.04, -0.28, 0.52, 0.02, P.steel);
      box(g, 0.10, 0.03, 0.04, -0.28, 0.68, 0.02, P.trim);
    } else if (kind === 'e') {
      const body = G();
      sphere(body, 0.30, 0, 0, 0, 14, 10, P.body, 0.86);
      addGeo(g, body, trs(0, 0.62, -0.02, 0, 1));
      // chân
      for (const sx of [-0.18, 0.18]) for (const sz of [-0.20, 0.20]) {
        cyl(g, 0.075, 0.065, 0.34, sx, 0.30, sz, 8, P.body2, true, true);
      }
      // đầu + vòi
      sphere(g, 0.20, 0, 0.74, 0.34, 12, 8, P.body, 1);
      cyl(g, 0.085, 0.055, 0.24, 0, 0.60, 0.50, 8, P.body, true, true);
      cyl(g, 0.055, 0.04, 0.22, 0, 0.44, 0.56, 8, P.body, true, true);
      cyl(g, 0.04, 0.03, 0.16, 0, 0.32, 0.62, 8, P.body, true, true);
      // ngà
      cone(g, 0.035, 0.20, -0.09, 0.68, 0.46, 7, P.face);
      cone(g, 0.035, 0.20, 0.09, 0.68, 0.46, 7, P.face);
      // tai + giáp đầu
      box(g, 0.10, 0.20, 0.05, -0.19, 0.80, 0.32, P.body2);
      box(g, 0.10, 0.20, 0.05, 0.19, 0.80, 0.32, P.body2);
      box(g, 0.30, 0.05, 0.26, 0, 0.88, 0.34, P.trim);
      // yên + giáp thân
      box(g, 0.34, 0.07, 0.34, 0, 0.86, -0.02, P.trim);
      box(g, 0.40, 0.16, 0.10, 0, 0.66, -0.30, P.body2);
      box(g, 0.44, 0.04, 0.12, 0, 0.74, -0.30, P.trim);
    } else if (kind === 'h') {
      const body = G();
      sphere(body, 0.27, 0, 0, 0, 14, 10, P.body, 0.9);
      addGeo(g, body, trs(0, 0.58, -0.04, 0, 1));
      for (const sx of [-0.16, 0.16]) for (const sz of [-0.18, 0.18]) {
        cyl(g, 0.065, 0.055, 0.36, sx, 0.28, sz, 8, P.body2, true, true);
      }
      // cổ xiên
      const neck = G(); cyl(neck, 0.13, 0.10, 0.40, 0, 0, 0, 10, P.body, true, true);
      const nm = m4(); nm[5] = Math.cos(0.5); nm[6] = Math.sin(0.5); nm[9] = -Math.sin(0.5); nm[10] = Math.cos(0.5); nm[13] = 0.74; nm[14] = 0.20;
      addGeo(g, neck, nm);
      // đầu ngựa
      box(g, 0.17, 0.16, 0.30, 0, 0.94, 0.38, P.body);
      box(g, 0.14, 0.12, 0.16, 0, 0.90, 0.54, P.body2);
      cone(g, 0.035, 0.10, -0.05, 1.00, 0.34, 6, P.body);
      cone(g, 0.035, 0.10, 0.05, 1.00, 0.34, 6, P.body);
      // bờm
      for (let i = 0; i < 4; i++) box(g, 0.05, 0.12, 0.05, 0, 0.92 + i * 0.03, 0.28 - i * 0.07, P.trim);
      // yên + giáp ngực
      box(g, 0.32, 0.06, 0.32, 0, 0.82, -0.04, P.trim);
      box(g, 0.36, 0.18, 0.08, 0, 0.62, -0.30, P.body2);
      box(g, 0.40, 0.04, 0.10, 0, 0.70, -0.30, P.trim);
      rider(g, P, 0.82, 'sword');
    } else if (kind === 'r') {
      box(g, 0.62, 0.10, 0.52, 0, 0.22, 0, P.body2);
      box(g, 0.52, 0.16, 0.42, 0, 0.34, 0, P.body);
      for (const sx of [-0.34, 0.34]) {
        const w = G(); cyl(w, 0.20, 0.20, 0.06, 0, 0, 0, 14, P.dark, true, true); ring(w, 0.13, 0.03, 0.035, 14, P.trim);
        // xoay trục Y → X (bánh xe quay quanh trục X)
        const rot = m4(); rot[0] = 0; rot[1] = 1; rot[4] = -1; rot[5] = 0;
        const t = m4(); t[12] = sx; t[13] = 0.24; t[14] = 0;
        addGeo(g, w, mul(t, rot));
      }
      box(g, 0.38, 0.30, 0.34, 0, 0.56, -0.02, P.body);
      box(g, 0.44, 0.05, 0.40, 0, 0.73, -0.02, P.trim);
      // cột cờ + cờ
      cyl(g, 0.022, 0.022, 0.70, 0.22, 0.80, -0.18, 6, P.steel, true, true);
      box(g, 0.02, 0.22, 0.26, 0.22, 1.06, -0.02, P.trim);
      // giáp mũi xe
      box(g, 0.40, 0.16, 0.05, 0, 0.42, 0.26, P.trim);
    } else if (kind === 'c') {
      box(g, 0.46, 0.12, 0.40, 0, 0.22, 0, P.body2);
      for (const sx of [-0.27, 0.27]) {
        const w = G(); cyl(w, 0.16, 0.16, 0.06, 0, 0, 0, 12, P.dark, true, true); ring(w, 0.10, 0.03, 0.035, 12, P.trim);
        const rot = m4(); rot[0] = 0; rot[1] = 1; rot[4] = -1; rot[5] = 0;
        const t = m4(); t[12] = sx; t[13] = 0.20; t[14] = 0;
        addGeo(g, w, mul(t, rot));
      }
      // nòng pháo nằm ngang (trục Z)
      const bar = G();
      cyl(bar, 0.10, 0.13, 0.62, 0, 0, 0, 14, P.dark, true, true);
      ring(bar, 0.13, 0.03, 0.31, 14, P.trim);
      ring(bar, 0.12, 0.03, -0.31, 14, P.trim);
      const rotX = m4(); rotX[5] = 0; rotX[6] = -1; rotX[9] = 1; rotX[10] = 0;
      const t = m4(); t[13] = 0.46; t[14] = 0.10;
      addGeo(g, bar, mul(t, rotX));
      sphere(g, 0.12, 0, 0.46, -0.24, 10, 7, P.body, 1);
      box(g, 0.24, 0.20, 0.22, 0, 0.40, -0.16, P.body);
      box(g, 0.30, 0.05, 0.26, 0, 0.52, -0.16, P.trim);
    } else {
      cyl(g, 0.24, 0.18, 0.40, 0, 0.38, 0, 12, P.body, false, false);
      box(g, 0.32, 0.06, 0.24, 0, 0.50, 0, P.trim);
      cyl(g, 0.13, 0.11, 0.10, 0, 0.62, 0, 10, P.skin, true, false);
      sphere(g, 0.115, 0, 0.70, 0, 10, 7, P.skin, 1);
      cyl(g, 0.155, 0.05, 0.16, 0, 0.80, 0, 10, P.trim, true, true);  // nón
      // khiên
      box(g, 0.06, 0.26, 0.22, -0.26, 0.40, 0.04, P.body2);
      box(g, 0.02, 0.10, 0.10, -0.30, 0.40, 0.04, P.trim);
      // giáo
      cyl(g, 0.018, 0.018, 0.70, 0.26, 0.46, 0.02, 6, P.steel, true, true);
      cone(g, 0.04, 0.12, 0.26, 0.84, 0.02, 6, P.trim);
      limbs(g, P, { base: 0.19, head: 0.70, pose: 'staff', headR: 0.115, drawHead: false, shoulder: 0.11 });
    }
    return g;
  }

  // ---------- CỜ VUA ----------
  function chPiece(kind, side) {
    const g = G(), P = PAL.chess[side];
    cyl(g, 0.40, 0.40, 0.06, 0, 0.03, 0, 20, P.dark, true, true);
    cyl(g, 0.37, 0.32, 0.06, 0, 0.09, 0, 20, P.body, true, true);
    ring(g, 0.34, 0.022, 0.12, 20, P.trim);
    if (kind === 'k') {
      lathe(g, [[0.30, 0.13], [0.22, 0.24], [0.16, 0.52], [0.20, 0.60], [0.13, 0.66], [0.17, 0.70]], 18, P.body);
      cyl(g, 0.20, 0.20, 0.05, 0, 0.73, 0, 16, P.trim, true, true);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        box(g, 0.06, 0.10, 0.06, Math.cos(a) * 0.15, 0.80, Math.sin(a) * 0.15, P.trim);
      }
      box(g, 0.05, 0.20, 0.05, 0, 0.94, 0, P.trim);
      box(g, 0.16, 0.05, 0.05, 0, 0.98, 0, P.trim);
      sphere(g, 0.04, 0, 0.88, 0, 8, 6, P.trim, 1);
      limbs(g, P, { base: 0.16, head: 0.65, pose: 'sword', headR: 0.115, shoulder: 0.14 });
    } else if (kind === 'q') {
      lathe(g, [[0.31, 0.13], [0.22, 0.26], [0.15, 0.56], [0.19, 0.64], [0.13, 0.70], [0.19, 0.74]], 18, P.body);
      cyl(g, 0.22, 0.19, 0.05, 0, 0.77, 0, 16, P.trim, true, true);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        sphere(g, 0.045, Math.cos(a) * 0.19, 0.82, Math.sin(a) * 0.19, 8, 6, P.trim, 1);
      }
      sphere(g, 0.07, 0, 0.87, 0, 10, 7, P.trim, 1);
      cone(g, 0.035, 0.10, 0, 0.92, 0, 8, P.trim);
      limbs(g, P, { base: 0.16, head: 0.66, pose: 'staff', headR: 0.115, shoulder: 0.12 });
    } else if (kind === 'r') {
      lathe(g, [[0.31, 0.13], [0.24, 0.24], [0.23, 0.60], [0.26, 0.66]], 18, P.body);
      cyl(g, 0.27, 0.27, 0.08, 0, 0.70, 0, 16, P.trim, true, true);
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * Math.PI * 2 + 0.4;
        box(g, 0.11, 0.14, 0.11, Math.cos(a) * 0.18, 0.80, Math.sin(a) * 0.18, P.body);
      }
      cyl(g, 0.10, 0.10, 0.06, 0, 0.75, 0, 12, P.body2, true, true);
    } else if (kind === 'b') {
      lathe(g, [[0.30, 0.13], [0.21, 0.26], [0.15, 0.50], [0.18, 0.58], [0.12, 0.64]], 18, P.body);
      sphere(g, 0.15, 0, 0.72, 0, 14, 9, P.body, 1.25);
      cone(g, 0.10, 0.16, 0, 0.84, 0, 12, P.body);
      sphere(g, 0.045, 0, 0.98, 0, 8, 6, P.trim, 1);
      box(g, 0.03, 0.14, 0.20, 0, 0.76, 0.11, P.trim);
      limbs(g, P, { base: 0.16, head: 0.63, pose: 'staff', headR: 0.105, shoulder: 0.11 });
    } else if (kind === 'n') {
      lathe(g, [[0.31, 0.13], [0.23, 0.24], [0.20, 0.34]], 18, P.body);
      const neck = G(); box(neck, 0.24, 0.40, 0.22, 0, 0, 0, P.body);
      const nm = m4(); nm[5] = Math.cos(0.35); nm[6] = Math.sin(0.35); nm[9] = -Math.sin(0.35); nm[10] = Math.cos(0.35); nm[13] = 0; nm[14] = 0.56;
      addGeo(g, neck, nm);
      box(g, 0.20, 0.20, 0.34, 0, 0.76, 0.10, P.body);      // đầu
      box(g, 0.16, 0.14, 0.16, 0, 0.70, 0.26, P.body2);     // mõm
      cone(g, 0.03, 0.08, -0.06, 0.86, 0.02, 6, P.body);    // tai
      cone(g, 0.03, 0.08, 0.06, 0.86, 0.02, 6, P.body);
      for (let i = 0; i < 4; i++) box(g, 0.04, 0.12, 0.05, 0, 0.78 - i * 0.07, -0.04 - i * 0.02, P.trim); // bờm
      box(g, 0.26, 0.05, 0.10, 0, 0.62, 0.16, P.trim);      // yên giáp
      rider(g, P, 0.64, 'sword');
    } else {
      lathe(g, [[0.30, 0.13], [0.22, 0.26], [0.15, 0.52], [0.18, 0.58]], 18, P.body);
      cyl(g, 0.20, 0.18, 0.04, 0, 0.61, 0, 16, P.trim, true, true);
      sphere(g, 0.13, 0, 0.70, 0, 12, 8, P.body, 1);
      ring(g, 0.10, 0.02, 0.62, 12, P.trim);
      limbs(g, P, { base: 0.16, head: 0.66, pose: 'guard', headR: 0.13, drawHead: false, shoulder: 0.10 });
    }
    return g;
  }

  // ---------- CỜ LẬT ----------
  function otPiece(side) {
    const g = G();
    const light = [0.94, 0.96, 1.0], dark = [0.09, 0.11, 0.15], rim = [0.42, 0.50, 0.60];
    const top = side === 'w' ? light : dark, bot = side === 'w' ? dark : light;
    cyl(g, 0.42, 0.42, 0.02, 0, 0.13, 0, 24, top, true, true);
    cyl(g, 0.44, 0.44, 0.10, 0, 0.07, 0, 24, rim, false, false);
    cyl(g, 0.42, 0.42, 0.02, 0, 0.01, 0, 24, bot, true, true);
    ring(g, 0.435, 0.012, 0.13, 24, [0.7, 0.78, 0.9]);
    return g;
  }

  // ---------- BÀN ----------
  function buildBoard(game) {
    const g = G();
    if (game === 'xiangqi') {
      const wood = [0.34, 0.21, 0.13], wood2 = [0.25, 0.15, 0.09], ink = [0.10, 0.06, 0.04], gold = [0.72, 0.55, 0.26];
      box(g, 10.6, 0.34, 11.6, 0, -0.17, 0, wood2);
      box(g, 10.2, 0.06, 11.2, 0, 0.01, 0, wood);
      for (let i = 0; i < 9; i++) {
        const x = i - 4;
        if (i === 0 || i === 8) lineXZ(g, x, -4.5, x, 4.5, 0.028, 0.045, gold);
        else { lineXZ(g, x, -4.5, x, -0.5, 0.024, 0.045, ink); lineXZ(g, x, 0.5, x, 4.5, 0.024, 0.045, ink); }
      }
      for (let j = 0; j < 10; j++) {
        const z = j - 4.5;
        lineXZ(g, -4, z, 4, z, j === 0 || j === 9 ? 0.028 : 0.024, 0.045, j === 0 || j === 9 ? gold : ink);
      }
      // cung
      lineXZ(g, -3, -3.5, -2, -2.5, 0.02, 0.046, ink);
      lineXZ(g, -2, -3.5, -3, -2.5, 0.02, 0.046, ink);
      lineXZ(g, 3, -3.5, 2, -2.5, 0.02, 0.046, ink);
      lineXZ(g, 2, -3.5, 3, -2.5, 0.02, 0.046, ink);
      lineXZ(g, -3, 3.5, -2, 2.5, 0.02, 0.046, ink);
      lineXZ(g, -2, 3.5, -3, 2.5, 0.02, 0.046, ink);
      lineXZ(g, 3, 3.5, 2, 2.5, 0.02, 0.046, ink);
      lineXZ(g, 2, 3.5, 3, 2.5, 0.02, 0.046, ink);
      // sông
      box(g, 8.0, 0.01, 0.9, 0, 0.042, 0, [0.20, 0.32, 0.34]);
      // viền
      for (const s of [-1, 1]) {
        box(g, 10.2, 0.10, 0.16, 0, 0.06, s * 5.55, gold);
        box(g, 0.16, 0.10, 11.2, s * 5.05, 0.06, 0, gold);
      }
    } else if (game === 'chess') {
      const light = [0.82, 0.77, 0.66], dark = [0.22, 0.24, 0.28], frame = [0.30, 0.20, 0.12], gold = [0.72, 0.56, 0.28];
      box(g, 9.0, 0.34, 9.0, 0, -0.17, 0, frame);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const col = (x + y) % 2 === 0 ? light : dark;
        box(g, 1.0, 0.05, 1.0, x - 3.5, 0.025, y - 3.5, col);
      }
      for (const s of [-1, 1]) {
        box(g, 8.2, 0.06, 0.14, 0, 0.05, s * 4.05, gold);
        box(g, 0.14, 0.06, 8.2, s * 4.05, 0.05, 0, gold);
      }
    } else {
      const felt = [0.10, 0.30, 0.22], line = [0.06, 0.16, 0.12], frame = [0.24, 0.16, 0.10];
      box(g, 9.0, 0.34, 9.0, 0, -0.17, 0, frame);
      box(g, 8.4, 0.05, 8.4, 0, 0.025, 0, felt);
      for (let i = 0; i <= 8; i++) {
        const p = i - 4;
        lineXZ(g, p, -4, p, 4, 0.02, 0.052, line);
        lineXZ(g, -4, p, 4, p, 0.02, 0.052, line);
      }
      for (const sx of [-2, 2]) for (const sz of [-2, 2]) {
        const d = G(); cyl(d, 0.06, 0.06, 0.012, 0, 0, 0, 12, [0.6, 0.72, 0.66], true, true);
        addGeo(g, d, trs(sx, 0.052, sz, 0, 1));
      }
    }
    return g;
  }

  // ================= GL =================
  const VS = `attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vN; varying vec3 vW; varying vec3 vC;
void main(){ vec4 w = uModel * vec4(aPos,1.0); vW = w.xyz; vN = normalize(mat3(uModel) * aNrm); vC = aCol;
  gl_Position = uMVP * vec4(aPos,1.0); }`;
  const FS = `precision mediump float;
varying vec3 vN; varying vec3 vW; varying vec3 vC;
uniform vec3 uLight; uniform vec3 uEye; uniform float uAlpha; uniform float uShine;
void main(){
  vec3 N = normalize(vN);
  vec3 L = normalize(-uLight);
  float d = max(dot(N,L),0.0);
  // đèn phụ từ bên phải để tượng không bị tối một nửa
  vec3 L2 = normalize(vec3(0.62,-0.18,-0.55));
  float d2 = max(dot(N,L2),0.0) * 0.22;
  vec3 V = normalize(uEye - vW);
  vec3 H = normalize(L+V);
  float sp = pow(max(dot(N,H),0.0), 30.0) * uShine;
  float rim = pow(1.0 - max(dot(N,V),0.0), 2.2) * 0.38;
  vec3 col = vC * (0.32 + 0.86*d + d2) + vec3(sp) + vec3(0.42,0.70,1.0)*rim;
  gl_FragColor = vec4(col, uAlpha);
}`;
  const FS_SHADOW = `precision mediump float;
uniform float uAlpha; uniform vec3 uShadowColor;
void main(){ gl_FragColor = vec4(uShadowColor, uAlpha); }`;

  let canvas = null, gl = null, prog = null, shadowProg = null, ok = false;
  let meshes = new Map(), boardMesh = null;
  let cam = { yaw: 0.22, pitch: 0.95, dist: 15, target: [0, -0.55, 0] };
  let vp = null, eye = [0, 8, 12], lightDir = [-0.42, -1.0, -0.34];
  let W = 1, H = 1, dpr = 1;
  let st = null, game = 'xiangqi';
  let anim = null, ghosts = [], flips = [], pulses = [], drops = [];
  let dragging = false, moved = 0, lastX = 0, lastY = 0, pinch = 0, startDist = 0, needsFit = true;
  let onCell = null, quality = 1, fxLevel = 2, clash = null;
  let preview = null, previewCam = { yaw: 0, pitch: 0.34, dist: 2.4, target: [0, 0.48, 0] };

  function compile(vs, fs) {
    const v = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(v, vs); gl.compileShader(v);
    if (!gl.getShaderParameter(v, gl.COMPILE_STATUS)) return null;
    const f = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(f, fs); gl.compileShader(f);
    if (!gl.getShaderParameter(f, gl.COMPILE_STATUS)) return null;
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }
  function upload(g) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.p), gl.STATIC_DRAW);
    const nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.n), gl.STATIC_DRAW);
    const cb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.c), gl.STATIC_DRAW);
    return { p: buf, n: nb, c: cb, count: g.p.length / 3 };
  }
  function meshFor(kind, side) {
    const key = game + ':' + kind + ':' + side;
    if (meshes.has(key)) return meshes.get(key);
    const g = game === 'xiangqi' ? xqPiece(kind, side) : game === 'chess' ? chPiece(kind, side) : otPiece(side);
    const m = upload(g); meshes.set(key, m); return m;
  }
  function bindBuf(loc, buf) {
    if (loc < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
  }
  function drawMesh(m, model, mvp, alpha, shine) {
    bindBuf(prog.aPos, m.p);
    bindBuf(prog.aNrm, m.n);
    bindBuf(prog.aCol, m.c);
    gl.uniformMatrix4fv(prog.uModel, false, model);
    gl.uniformMatrix4fv(prog.uMVP, false, mvp);
    gl.uniform1f(prog.uAlpha, alpha === undefined ? 1 : alpha);
    gl.uniform1f(prog.uShine, shine === undefined ? 0.55 : shine);
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }

  function init(cv) {
    if (canvas && canvas !== cv) {
      meshes.clear(); boardMesh = null; pulseMesh = null;   // GL resource thuộc context cũ
    }
    canvas = cv;
    try {
      gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: false }) ||
        canvas.getContext('experimental-webgl');
    } catch (e) { gl = null; }
    if (!gl) { ok = false; return false; }
    prog = compile(VS, FS); shadowProg = compile(VS, FS_SHADOW);
    if (!prog || !shadowProg) { ok = false; return false; }
    prog.aPos = gl.getAttribLocation(prog, 'aPos');
    prog.aNrm = gl.getAttribLocation(prog, 'aNrm');
    prog.aCol = gl.getAttribLocation(prog, 'aCol');
    prog.uMVP = gl.getUniformLocation(prog, 'uMVP');
    prog.uModel = gl.getUniformLocation(prog, 'uModel');
    prog.uLight = gl.getUniformLocation(prog, 'uLight');
    prog.uEye = gl.getUniformLocation(prog, 'uEye');
    prog.uAlpha = gl.getUniformLocation(prog, 'uAlpha');
    prog.uShine = gl.getUniformLocation(prog, 'uShine');
    shadowProg.aPos = gl.getAttribLocation(shadowProg, 'aPos');
    shadowProg.aNrm = gl.getAttribLocation(shadowProg, 'aNrm');
    shadowProg.aCol = gl.getAttribLocation(shadowProg, 'aCol');
    shadowProg.uMVP = gl.getUniformLocation(shadowProg, 'uMVP');
    shadowProg.uModel = gl.getUniformLocation(shadowProg, 'uModel');
    shadowProg.uAlpha = gl.getUniformLocation(shadowProg, 'uAlpha');
    shadowProg.uShadowColor = gl.getUniformLocation(shadowProg, 'uShadowColor');
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0.035, 0.055, 0.09, 1);
    bindInput();
    ok = true;
    return true;
  }

  function bindInput() {
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => {
      if (!ok) return;
      dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      lastX = e.clientX; lastY = e.clientY;
      if (moved > 4) {
        if (preview) {
          preview.yaw -= dx * 0.012;
          preview.pitch = Math.max(0.08, Math.min(1.2, preview.pitch + dy * 0.008));
        } else {
          cam.yaw -= dx * 0.006;
          cam.pitch = Math.max(0.22, Math.min(1.45, cam.pitch + dy * 0.005));
        }
        e.preventDefault();
      }
    });
    const up = e => {
      if (!dragging) return;
      dragging = false;
      if (moved < 6 && onCell) {
        const c = pick(e.clientX, e.clientY);
        if (c) onCell(c);
      }
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', () => { dragging = false; });
    canvas.addEventListener('wheel', e => {
      if (!ok) return;
      if (preview) preview.dist = Math.max(1.8, Math.min(5, preview.dist + e.deltaY * 0.003));
      else cam.dist = Math.max(7, Math.min(28, cam.dist + e.deltaY * 0.01));
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      if (e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (!pinch) pinch = d;
        else { cam.dist = Math.max(7, Math.min(28, cam.dist * (pinch / d))); pinch = d; }
        e.preventDefault();
      }
    }, { passive: false });
    canvas.addEventListener('touchend', () => { pinch = 0; });
  }

  function resize() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; needsFit = true; }
    if (gl) gl.viewport(0, 0, pw, ph);
  }

  function boardDims() {
    if (game === 'xiangqi') return { w: 9, h: 10 };
    return { w: 8, h: 8 };
  }
  function cellPos(x, y) {
    const d = boardDims();
    return [x - (d.w - 1) / 2, y - (d.h - 1) / 2];
  }
  function kindHeight(kind, g) {
    if (g === 'xiangqi') return kind === 'k' ? 1.2 : kind === 'e' ? 1.0 : kind === 'h' ? 1.05 : kind === 'r' ? 1.0 : 0.9;
    if (g === 'chess') return kind === 'k' ? 1.05 : kind === 'q' ? 0.98 : kind === 'n' ? 0.9 : 0.85;
    return 0.2;
  }

  function buildCamera() {
    const C = preview ? previewCam : cam;
    const cp = Math.cos(C.pitch), sp = Math.sin(C.pitch);
    eye = [C.target[0] + Math.sin(C.yaw) * cp * C.dist,
      C.target[1] + sp * C.dist,
      C.target[2] + Math.cos(C.yaw) * cp * C.dist];
    const proj = perspective(0.85, W / H, 0.1, 100);
    const view = lookAt(eye, cam.target, [0, 1, 0]);
    vp = mul(proj, view);
    return vp;
  }

  function fitCamera() {
    const d = boardDims();
    const hw = d.w / 2 + 0.7, hd = d.h / 2 + 0.7;
    const corners = [[-hw, 0, -hd], [hw, 0, -hd], [-hw, 0, hd], [hw, 0, hd], [-hw, 0.55, 0], [hw, 0.55, 0]];
    for (let iter = 0; iter < 14; iter++) {
      buildCamera();
      let k = 0;
      for (const c of corners) {
        const p = project(c[0], c[1], c[2]);
        if (!p.ok) { k = 2; break; }
        k = Math.max(k, Math.abs(p.x - W / 2) / (W / 2), Math.abs(p.y - H / 2) / (H / 2));
      }
      if (k > 0.97) cam.dist *= 1.06;
      else if (k < 0.90) cam.dist *= 0.965;
      else break;
    }
    needsFit = false;
  }

  function project(x, y, z) {
    if (!vp) return { x: 0, y: 0, ok: false };
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (w <= 0.0001) return { x: 0, y: 0, ok: false };
    const cx = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w;
    const cy = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w;
    return { x: (cx * 0.5 + 0.5) * W, y: (1 - (cy * 0.5 + 0.5)) * H, ok: true };
  }
  function pick(clientX, clientY) {
    if (!vp || !canvas) return null;
    const r = canvas.getBoundingClientRect();
    const nx = ((clientX - r.left) / r.width) * 2 - 1;
    const ny = 1 - ((clientY - r.top) / r.height) * 2;
    const inv = invert(vp);
    const un = (x, y, z) => {
      const w = inv[3] * x + inv[7] * y + inv[11] * z + inv[15];
      return [(inv[0] * x + inv[4] * y + inv[8] * z + inv[12]) / w,
        (inv[1] * x + inv[5] * y + inv[9] * z + inv[13]) / w,
        (inv[2] * x + inv[6] * y + inv[10] * z + inv[14]) / w];
    };
    const a = un(nx, ny, -1), b = un(nx, ny, 1);
    const dy = b[1] - a[1];
    if (Math.abs(dy) < 1e-6) return null;
    const t = (0.35 - a[1]) / dy;
    const wx = a[0] + (b[0] - a[0]) * t;
    const wz = a[2] + (b[2] - a[2]) * t;
    const d = boardDims();
    const cx = Math.round(wx + (d.w - 1) / 2);
    const cy = Math.round(wz + (d.h - 1) / 2);
    if (cx < 0 || cy < 0 || cx >= d.w || cy >= d.h) return null;
    return { x: cx, y: cy };
  }

  // ---------- animation ----------
  function setState(next, info) {
    if (!next) return;
    const changedGame = next.game !== game;
    game = next.game;
    if (changedGame) { meshes.clear(); boardMesh = null; cam.dist = game === 'xiangqi' ? 20 : 16; needsFit = true; }
    if (!boardMesh) boardMesh = upload(buildBoard(game));
    st = next;
    if (fxLevel === 0) { anim = null; ghosts = []; flips = []; drops = []; pulses = []; }
    if (info && fxLevel > 0) {
      const [fx, fz] = cellPos(info.fromX, info.fromY);
      const [tx, tz] = cellPos(info.x, info.y);
      const jump = info.piece === 'h' ? 0.55 : info.special === 'flying' ? 0.2 : 0;
      anim = {
        t: 0, dur: 0.30, fx, fz, tx, tz, jump,
        kind: info.piece, side: info.side,
        victim: info.captured ? { kind: info.captured.t, side: info.captured.s } : null
      };
      if (info.special === 'castle') {
        const base = info.side === 'w' ? 7 : 0;
        const kTo = info.castle === 'K' ? 6 : 2, rFrom = info.castle === 'K' ? 7 : 0, rTo = info.castle === 'K' ? 5 : 3;
        const [kx, kz] = cellPos(4, base), [ktx, ktz] = cellPos(kTo, base);
        const [rx, rz] = cellPos(rFrom, base), [rtx, rtz] = cellPos(rTo, base);
        anim.castle = { k: { fx: kx, fz: kz, tx: ktx, tz: ktz }, r: { fx: rx, fz: rz, tx: rtx, tz: rtz } };
      }
      if (info.special === 'flip' && info.flips) {
        for (const f of info.flips) {
          const [x, z] = cellPos(f.x, f.y);
          flips.push({ x, z, t: 0, dur: 0.34, side: info.side === 'b' ? 'w' : 'b' });
        }
        const [px, pz] = cellPos(info.x, info.y);
        drops.push({ x: px, z: pz, t: 0, dur: 0.26 });
      }
      if (info.special === 'promo') pulses.push({ x: tx, z: tz, t: 0, dur: 0.7 });
      if (st.check) {
        const k = findKing(st, st.turn);
        if (k) { const [cx, cz] = cellPos(k.x, k.y); pulses.push({ x: cx, z: cz, t: 0, dur: 0.9, check: true }); }
      }
    }
    if (st.status !== 'playing' && st.winner) {
      const k = findKing(st, st.winner);
      if (k) { const [x, z] = cellPos(k.x, k.y); pulses.push({ x, z, t: 0, dur: 2.4, check: true }); }
    }
  }
  function reset(next) {
    st = next;
    clash = null;
    anim = null; ghosts = []; flips = []; pulses = []; drops = [];
    if (next) {
      game = next.game;
      cam.dist = game === 'xiangqi' ? 20 : 16;
      cam.yaw = 0.22; cam.pitch = 0.95;
      cam.target = [0, -0.55, 0];
      meshes.clear(); boardMesh = null; needsFit = true;
    }
    if (!boardMesh && next) boardMesh = upload(buildBoard(next.game));
  }
  function findKing(s, side) {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const p = s.board[y][x];
      if (p && p.t === 'k' && p.s === side) return { x, y };
    }
    return null;
  }

  // ---------- render ----------
  function frame(dt) {
    if (!ok) return;
    if (preview) {
      resize();
      const pmvp = buildCamera();
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform3fv(prog.uLight, lightDir);
      gl.uniform3fv(prog.uEye, eye);
      gl.enableVertexAttribArray(prog.aPos);
      gl.enableVertexAttribArray(prog.aNrm);
      gl.enableVertexAttribArray(prog.aCol);
      const mesh = meshFor(preview.kind, preview.side);
      const model = trs(0, 0, 0, 0, 1);
      drawMesh(mesh, model, mul(pmvp, model), 1, 0.85);
      return;
    }
    if (!st) return;
    resize();
    if (needsFit) fitCamera();
    const mvp = buildCamera();
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform3fv(prog.uLight, lightDir);
    gl.uniform3fv(prog.uEye, eye);
    gl.enableVertexAttribArray(prog.aPos);
    gl.enableVertexAttribArray(prog.aNrm);
    gl.enableVertexAttribArray(prog.aCol);

    // bàn
    const boardModel = m4();
    drawMesh(boardMesh, boardModel, mvp, 1, 0.18);

    // cập nhật anim — cutscene ăn quân (do slides của board-ui đếm) thay anim thường
    if (clash && clash.p >= 0 && clash.p < 1) anim = null;
    if (anim) { anim.t += dt; if (anim.t > anim.dur + 0.1) anim = null; }
    for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i].t += dt; if (ghosts[i].t > 0.4) ghosts.splice(i, 1); }
    for (let i = flips.length - 1; i >= 0; i--) { flips[i].t += dt; if (flips[i].t > flips[i].dur) flips.splice(i, 1); }
    for (let i = drops.length - 1; i >= 0; i--) { drops[i].t += dt; if (drops[i].t > drops[i].dur) drops.splice(i, 1); }
    for (let i = pulses.length - 1; i >= 0; i--) { pulses[i].t += dt; if (pulses[i].t > pulses[i].dur) pulses.splice(i, 1); }

    // thu thập quân
    const list = [];
    const skip = new Set();
    if (anim) {
      const [tx, tz] = [Math.round(anim.tx + (boardDims().w - 1) / 2), Math.round(anim.tz + (boardDims().h - 1) / 2)];
      skip.add(tx + ':' + tz);
      if (anim.castle) {
        const base = game === 'chess' ? (anim.side === 'w' ? 7 : 0) : 0;
        const kTo = anim.castle.k.tx > 0 ? 6 : 2;
        const rTo = anim.castle.r.tx > 0 ? 5 : 3;
        skip.add(kTo + ':' + base); skip.add(rTo + ':' + base);
      }
      if (anim.victim) ghosts.push({ x: anim.tx, z: anim.tz, kind: anim.victim.kind, side: anim.victim.side, t: 0 });
    }
    // cutscene ăn quân: hai quân đối đầu ngắn, đếm bằng slides + cubic ease ở board-ui
    if (clash && clash.p >= 0 && clash.p < 1) {
      const v = clash.data.victim, a = clash.data.attacker;
      const [vx, vz] = cellPos(v.x, v.y);
      const [ax, az] = cellPos(a.fromX, a.fromY), [bx, bz] = cellPos(a.toX, a.toY);
      skip.add(v.x + ':' + v.y);
      const dx = bx - ax, dz = bz - az, dl = Math.hypot(dx, dz) || 1;
      const p = clash.p;
      const e = p < 0.45 ? p / 0.45 : 1;
      const back = p > 0.62 ? (p - 0.62) / 0.38 : 0;
      const lunge = Math.sin(Math.min(1, p / 0.5) * Math.PI) * 0.30 - back * 0.12;
      list.push({
        x: ax + dx * e + dx / dl * lunge, z: az + dz * e + dz / dl * lunge,
        y: 0.05 * Math.sin(p * Math.PI), kind: a.kind, side: a.side, flip: null
      });
      if (p < 0.72) {
        const k = p / 0.72;
        list.push({ x: vx + dx / dl * k * 0.12, z: vz + dz / dl * k * 0.12, y: -k * 0.16,
          kind: v.kind, side: v.side, flip: null, alpha: 1 - k, scale: 1 - k * 0.35 });
      }
    }
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const p = st.board[y][x];
      if (!p) continue;
      if (skip.has(x + ':' + y)) continue;
      const [wx, wz] = cellPos(x, y);
      const fl = flips.find(f => Math.abs(f.x - wx) < 0.01 && Math.abs(f.z - wz) < 0.01);
      const dr = drops.find(f => Math.abs(f.x - wx) < 0.01 && Math.abs(f.z - wz) < 0.01);
      const item = { x: wx, z: wz, kind: p.t, side: fl ? fl.side : p.s, flip: fl || null };
      if (dr) { const k = Math.min(1, dr.t / dr.dur); item.y = (1 - k) * 0.9; item.scale = 0.6 + k * 0.4; }
      list.push(item);
    }
    // quân đang bay
    if (anim) {
      const k = Math.min(1, anim.t / anim.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const arc = Math.sin(k * Math.PI) * anim.jump;
      const y = arc;
      if (anim.castle) {
        const put = (o, kind) => {
          const ee = Math.min(1, anim.t / (anim.dur * 0.9));
          const x = o.fx + (o.tx - o.fx) * ee, z = o.fz + (o.tz - o.fz) * ee;
          list.push({ x, z, y: 0.05 * Math.sin(ee * Math.PI), kind, side: anim.side, flip: null });
        };
        put(anim.castle.k, 'k'); put(anim.castle.r, 'r');
      } else {
        list.push({ x: anim.fx + (anim.tx - anim.fx) * e, z: anim.fz + (anim.tz - anim.fz) * e, y, kind: anim.kind, side: anim.side, flip: null });
      }
    }
    // quân bị ăn mờ dần
    for (const gh of ghosts) {
      const k = Math.min(1, gh.t / 0.4);
      list.push({ x: gh.x, z: gh.z, y: -k * 0.25, kind: gh.kind, side: gh.side, flip: null, alpha: 1 - k, scale: 1 - k * 0.4 });
    }

    // ---- bóng đổ ----
    gl.useProgram(shadowProg);
    if (shadowProg.aPos >= 0) gl.enableVertexAttribArray(shadowProg.aPos);
    if (shadowProg.aNrm >= 0) gl.enableVertexAttribArray(shadowProg.aNrm);
    if (shadowProg.aCol >= 0) gl.enableVertexAttribArray(shadowProg.aCol);
    gl.disable(gl.CULL_FACE);
    gl.uniform1f(shadowProg.uAlpha, 0.30);
    gl.uniform3f(shadowProg.uShadowColor, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    const sm = shadowMatrix();
    for (const it of list) {
      const mesh = meshFor(it.kind, it.side);
      const bs = game === 'xiangqi' ? 1.12 : 1;
      const model = trs(it.x, 0.008, it.z, it.side === 'b' ? Math.PI : 0, (it.scale || 1) * bs);
      const m2 = mul(sm, model);
      gl.uniformMatrix4fv(shadowProg.uMVP, false, mul(mvp, m2));
      gl.uniformMatrix4fv(shadowProg.uModel, false, m2);
      bindBuf(shadowProg.aPos, mesh.p);
      bindBuf(shadowProg.aNrm, mesh.n);
      bindBuf(shadowProg.aCol, mesh.c);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);

    // ---- quân ----
    gl.useProgram(prog);
    gl.uniform3fv(prog.uLight, lightDir);
    gl.uniform3fv(prog.uEye, eye);
    gl.enableVertexAttribArray(prog.aPos);
    gl.enableVertexAttribArray(prog.aNrm);
    gl.enableVertexAttribArray(prog.aCol);
    for (const it of list) {
      const mesh = meshFor(it.kind, it.side);
      let ry = it.side === 'b' ? Math.PI : 0;
      let y = it.y || 0;
      let sc = it.scale || 1;
      if (it.flip) {
        const k = Math.min(1, it.flip.t / it.flip.dur);
        const e = k * k * (3 - 2 * k);
        // lật quanh trục X: dùng scaleY âm để mô phỏng, kèm nhấc lên
        ry = 0;
        const flipAngle = e * Math.PI;
        const m = m4();
        const c = Math.cos(flipAngle), s = Math.sin(flipAngle);
        m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
        m[13] = 0.06 + Math.sin(flipAngle) * 0.06;
        const model = mul(trs(it.x, y, it.z, 0, sc * (game === 'xiangqi' ? 1.12 : 1)), m);
        drawMesh(mesh, model, mul(mvp, model), 1, 0.5);
        continue;
      }
      if (it.alpha !== undefined) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      }
      const baseScale = 1.14;
      const model = trs(it.x, y, it.z, ry, sc * baseScale);
      drawMesh(mesh, model, mul(mvp, model), it.alpha === undefined ? 1 : Math.max(0.05, it.alpha), 0.55);
      if (it.alpha !== undefined) { gl.depthMask(true); gl.disable(gl.BLEND); }
    }

    // ---- vòng chiếu / phong cấp ----
    for (const p of pulses) {
      const k = p.t / p.dur;
      const a = Math.sin(k * Math.PI) * (p.check ? 0.85 : 0.6);
      drawPulse(p.x, p.z, p.check ? [1, 0.18, 0.24] : [1, 0.84, 0.36], a, 0.5 + k * 0.35);
    }
  }
  function shadowMatrix() {
    const lx = lightDir[0], ly = lightDir[1], lz = lightDir[2];
    const m = m4();
    m[4] = -lx / ly; m[6] = -lz / ly; m[13] = 0.012;
    m[5] = 0;
    return m;
  }
  let pulseMesh = null;
  function drawPulse(x, z, col, alpha, scale) {
    if (!pulseMesh) {
      const g = G();
      for (let i = 0; i < 40; i++) {
        const a0 = i / 40 * Math.PI * 2, a1 = (i + 1) / 40 * Math.PI * 2;
        quad(g, [Math.cos(a0) * 0.42, 0, Math.sin(a0) * 0.42], [Math.cos(a0) * 0.5, 0, Math.sin(a0) * 0.5],
          [Math.cos(a1) * 0.5, 0, Math.sin(a1) * 0.5], [Math.cos(a1) * 0.42, 0, Math.sin(a1) * 0.42], [1, 1, 1]);
      }
      pulseMesh = upload(g);
    }
    gl.useProgram(shadowProg);
    if (shadowProg.aPos >= 0) gl.enableVertexAttribArray(shadowProg.aPos);
    if (shadowProg.aNrm >= 0) gl.enableVertexAttribArray(shadowProg.aNrm);
    if (shadowProg.aCol >= 0) gl.enableVertexAttribArray(shadowProg.aCol);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.uniform1f(shadowProg.uAlpha, alpha * 0.9);
    gl.uniform3fv(shadowProg.uShadowColor, col);
    const model = trs(x, 0.06, z, 0, scale);
    gl.uniformMatrix4fv(shadowProg.uMVP, false, mul(vp, model));
    gl.uniformMatrix4fv(shadowProg.uModel, false, model);
    bindBuf(shadowProg.aPos, pulseMesh.p);
    bindBuf(shadowProg.aNrm, pulseMesh.n);
    bindBuf(shadowProg.aCol, pulseMesh.c);
    gl.drawArrays(gl.TRIANGLES, 0, pulseMesh.count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(prog);
  }

  HA.Board3D = {
    init,
    get available() { return ok; },
    setState,
    reset,
    frame,
    resize,
    project,
    pick,
    get game() { return game; },
    get camera() { return cam; },
    setCellHandler(fn) { onCell = fn; },
    setQuality(q) { quality = q; },
    setClash(p, data) { clash = (p >= 0 && p < 1 && data) ? { p, data } : null; },
    setPreview(o) {
      preview = o || null;
      if (preview) {
        previewCam.yaw = preview.yaw === undefined ? 0 : preview.yaw;
        previewCam.pitch = preview.pitch === undefined ? 0.34 : preview.pitch;
        previewCam.dist = preview.dist === undefined ? 2.0 : preview.dist;
      }
    },
    get preview() { return preview; },
    get clashActive() { return !!(clash && clash.p >= 0 && clash.p < 1); },
    setFx(v) { fxLevel = v | 0; if (!fxLevel) { anim = null; ghosts = []; flips = []; drops = []; pulses = []; } },
    heightOf: kindHeight,
    cellPos,
    dispose() { ok = false; gl = null; meshes.clear(); boardMesh = null; },
    _dbg: () => ({ ok, meshes: meshes.size, game, W, H })
  };
})();
