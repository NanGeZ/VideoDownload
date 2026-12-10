/**
 * 打包 Windows 版前，把 better-sqlite3 的原生模块替换为 win32-x64 + Electron ABI 预编译产物。
 * 用法：node scripts/prepare-win-sqlite.mjs
 * 说明：本机(linux)测试用的 .node 会备份为 build/Release/better_sqlite3.node.host；
 *      打包完成后如需恢复本机运行，执行：node scripts/prepare-win-sqlite.mjs --restore
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const modDir = path.join(root, 'node_modules', 'better-sqlite3');
const releaseDir = path.join(modDir, 'build', 'Release');
const target = path.join(releaseDir, 'better_sqlite3.node');
const host = target + '.host';

const restore = process.argv.includes('--restore');

if (restore) {
  if (!fs.existsSync(host)) throw new Error('未找到宿主平台备份 ' + host);
  fs.copyFileSync(host, target);
  console.log('已恢复本机(native)模块:', target);
  process.exit(0);
}

const version = JSON.parse(fs.readFileSync(path.join(modDir, 'package.json'), 'utf8')).version;
const abi = execFileSync('node', ['-e', `console.log(require('node-abi').getAbi(require('./node_modules/electron/package.json').version,'electron'))`], { cwd: root }).toString().trim();
const url = `https://github.com/WiseLibs/better-sqlite3/releases/download/v${version}/better-sqlite3-v${version}-electron-v${abi}-win32-x64.tar.gz`;

console.log('下载 win32 预编译模块:', url);
const res = await fetch(url);
if (!res.ok) throw new Error(`下载失败 ${res.status}`);
const tarball = path.join(root, 'node_modules', '.win-sqlite.tar.gz');
fs.writeFileSync(tarball, Buffer.from(await res.arrayBuffer()));

// 解压 tar.gz（使用系统 tar）
const tmp = fs.mkdtempSync(path.join(root, 'node_modules', '.win-sqlite-'));
execFileSync('tar', ['-xzf', tarball, '-C', tmp]);
const winNode = path.join(tmp, 'build', 'Release', 'better_sqlite3.node');
if (!fs.existsSync(winNode)) throw new Error('预编译包中未找到 better_sqlite3.node');

if (!fs.existsSync(host) && fs.existsSync(target)) fs.copyFileSync(target, host);
fs.mkdirSync(releaseDir, { recursive: true });
fs.copyFileSync(winNode, target);
fs.rmSync(tarball, { force: true });
fs.rmSync(tmp, { recursive: true, force: true });
console.log('已替换为 win32-x64 Electron ABI', abi, '模块:', target);
console.log('打包完成后可执行 node scripts/prepare-win-sqlite.mjs --restore 恢复本机模块');
