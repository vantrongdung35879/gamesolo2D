/* Tái lập pixelfx-runtime.js từ nguồn chính thức patch-gg/pixelfx.
 * Chạy: npm run build:pfx   (cần mạng lần đầu để clone + lấy esbuild)
 * Game khi chơi KHÔNG cần lệnh này — bundle đã được commit cùng thư mục.
 */
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execSync } from 'node:child_process';

const root = resolve('.');
const tmp = mkdtempSync(join(tmpdir(), 'ha-pixelfx-'));
const src = join(tmp, 'pixelfx');

const ids = [
  ['melee', 'sword-slash'], ['melee', 'double-slash'], ['melee', 'heavy-cleave'],
  ['melee', 'uppercut'], ['melee', 'thrust'], ['melee', 'scythe-reap'],
  ['melee', 'hammer-smash'], ['melee', 'claw-swipe'],
  ['impacts', 'blunt-hit'], ['impacts', 'crit-hit'], ['impacts', 'hit-spark'],
  ['impacts', 'parry'], ['impacts', 'shield-block'], ['impacts', 'ground-slam'],
  ['projectiles', 'energy-disc'], ['projectiles', 'arrow'], ['projectiles', 'magic-missile'],
  ['fire', 'flame-pillar'], ['ice', 'frost-nova'], ['lightning', 'lightning-strike'],
  ['nature', 'earth-spike'], ['water', 'geyser'], ['shadow', 'black-hole'],
  ['arcane', 'arcane-orb'], ['holy', 'smite']
];

try {
  console.log('Cloning patch-gg/pixelfx...');
  execSync(`git clone --depth 1 https://github.com/patch-gg/pixelfx.git "${src}"`, { stdio: 'inherit' });

  const imports = ids.map(([cat, name], i) =>
    `import * as fx${i} from "./src/fx/${cat}/${name}.js";`).join('\n');
  const registry = ids.map(([cat, name], i) =>
    `    "${cat}/${name}": fx${i}`).join(',\n');
  const entry = `import * as core from "./src/core/index.js";\n${imports}\n\n` +
    `window.HA = window.HA || {};\n` +
    `window.HA.PixelFX = { ...core, version: "0.3.1", registry: {\n${registry}\n  } };\n`;
  writeFileSync(join(src, 'ha-entry.js'), entry);

  const out = join(root, 'pixelfx-runtime.js');
  console.log('Bundling with esbuild...');
  execSync(`npx --yes esbuild@0.25.10 "${join(src, 'ha-entry.js')}" --bundle --format=iife --minify --outfile="${out}"`, { stdio: 'inherit' });
  console.log('Done:', out);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
