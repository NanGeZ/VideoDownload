/**
 * 预下载 Electron 二进制到 @electron/get 缓存（绕过 got 下载器的网络问题）。
 * 用法：node scripts/fetch-electron.mjs [version]
 * 缓存布局：~/.cache/electron/<sha256(dirUrl)>/<filename>（与 @electron/get Cache 一致）
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const version = process.argv[2] ?? JSON.parse(fs.readFileSync(new URL('../node_modules/electron/package.json', import.meta.url), 'utf8')).version;
const mirror = process.env.ELECTRON_MIRROR ?? 'https://registry.npmmirror.com/-/binary/electron/';
const cacheRoot = path.join(os.homedir(), '.cache', 'electron');

const targets = [
  { platform: 'linux', arch: 'x64' },
  { platform: 'win32', arch: 'x64' },
];

function cacheDirFor(dirUrl) {
  return createHash('sha256').update(dirUrl).digest('hex');
}

async function download(url, dest) {
  if (fs.existsSync(dest)) {
    console.log('已缓存:', path.basename(dest));
    return;
  }
  console.log('下载:', url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`下载失败 ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  console.log(`完成: ${path.basename(dest)} (${(buf.length / 1024 / 1024).toFixed(1)}MB)`);
}

for (const t of targets) {
  const file = `electron-v${version}-${t.platform}-${t.arch}.zip`;
  const dirUrl = `${mirror}v${version}`; // @electron/get 的 customDir 默认为 'v'+version
  const dest = path.join(cacheRoot, cacheDirFor(dirUrl), file);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await download(`${dirUrl}/${file}`, dest);
      break;
    } catch (err) {
      console.error(`第 ${attempt} 次失败:`, err.message);
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
console.log('Electron 二进制缓存就绪:', cacheRoot);
