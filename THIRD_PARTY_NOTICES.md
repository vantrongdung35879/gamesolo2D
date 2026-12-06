# THIRD_PARTY_NOTICES

## pixelfx — https://github.com/patch-gg/pixelfx

- Giấy phép: **MIT** (theo công bố của dự án).
- Trạng thái trong dự án này: **chưa vendor, chưa cài package**.
- Lý do: thư viện phát hành dạng TypeScript/ESM cần bước build; dự án hiện chạy trực tiếp
  bằng `<script>` thuần, không có bundler. Việc copy mã TS vào sẽ làm hỏng pipeline.
- Các hiệu ứng trong `js/vfx.js` được **viết mới** bằng Canvas 2D, không sao chép mã pixelfx.
  Catalog của pixelfx được dùng làm **tham chiếu ý tưởng** (tên effect: `melee/sword-slash`,
  `impacts/hit-spark`, `lightning/lightning-strike`...).
- Khi tích hợp thật: giữ nguyên header license MIT + copyright của pixelfx trong thư mục
  `vendor/pixelfx/` và cập nhật file này.

## Video tham chiếu

- Không có frame, sprite, nhân vật, logo, UI, nhạc hay font nào từ video được đưa vào game.
- Video chỉ dùng để phân tích nhịp điệu, bố cục, cách đặt hiệu ứng. Xem `design/reference-videos/`.

## Font

- Chỉ dùng font hệ thống (`Segoe UI`, `system-ui`, `Inter` nếu có sẵn trên máy).
- **Không** dùng Patch Pixel font.

## Âm thanh

- Toàn bộ SFX và nhạc nền được tổng hợp tại chỗ bằng WebAudio (oscillator + noise buffer).
- Không có file âm thanh nào lấy từ nguồn ngoài.

## Server online

- `server.js` dùng **Node.js core** (`http`, `crypto`, `vm`, `fs`), không dependency, không license bổ sung.
- `package.json` chỉ khai báo script `start`; không cài package nào.
- Không có API key/secret trong frontend; token reconnect là random sinh ra lúc vào phòng, lưu localStorage của người chơi.


## Ảnh tham chiếu phong cách
- Người dùng cung cấp ảnh nhân vật anime để định hướng mỹ thuật. Không có pixel, logo, trang phục hay thiết kế nào được nhúng vào game.
- Toàn bộ nhân vật trong game vẫn vẽ bằng Canvas 2D theo skeleton/pose riêng.


## Nhân vật vector
- Toàn bộ nhân vật, giáp, vũ khí và visor được vẽ bằng path Canvas 2D trong `fighter.js`. Không dùng sprite, texture hay asset tải từ Internet.
- Tham khảo cảm hứng từ video/ảnh người dùng gửi (tư thế, mật độ chi tiết, bảng màu) nhưng không sao chép hình dạng nhân vật, logo hay thiết kế cụ thể.


## Pixelfx (runtime bundle)
- `pixelfx-runtime.js` được build từ https://github.com/patch-gg/pixelfx, commit `5294518ce7c72e48b6100a744596e0acf57f2826`, version 0.3.1.
- License MIT. Copyright (c) 2026 Patch; Copyright (c) 2026 Hugo Duprez.
- Một số effect trong thư viện ghi nguồn Sprite Fusion (MIT, Copyright (c) 2026 Hugo Duprez) — notice gốc được giữ trong source Pixelfx; không sao chép asset ngoài bundle đã build.
- Bundle chỉ chứa 25 effect được dùng, không phải toàn bộ 244 effect. Dùng `?pfx=0` để tắt; game vẫn chạy nếu bundle lỗi.


## Pixelfx (đã bundle)
- Nguồn: https://github.com/patch-gg/pixelfx — commit `5294518ce7c72e48b6100a744596e0acf57f2826` (2026-11-12), phiên bản 0.3.1, **MIT License**.
- `pixelfx-runtime.js` là bundle IIFE của core + 25 effect module được chọn lọc (melee, impacts, projectiles, fire, ice, lightning, nature, water, shadow, arcane, holy). Không đưa toàn bộ source repo vào game.
- Một số effect có ghi chú "adapted from Sprite Fusion's open-source pixel-art VFX, MIT License, Copyright (c) 2026 Hugo Duprez" ngay trong file nguồn; giữ nguyên ghi chú đó trong bundle và ở đây.
- Build lại bằng `npm run build:pfx`; script tải nguồn chính thức và gọi esbuild, không dùng CDN lúc chơi.
- Không dùng font, sprite, âm thanh hay nhân vật từ MUGEN/anime/YouTube.
