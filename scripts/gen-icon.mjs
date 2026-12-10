/**
 * 生成品牌图标：build/icon.png (512) 与 build/icon.ico (16/32/48/64/128/256 PNG 条目)
 * 纯 Node 实现（无第三方依赖）：4x4 超采样绘制 → PNG 编码 → ICO 打包。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'build');
fs.mkdirSync(outDir, { recursive: true });

// ---------- 绘制 ----------
function drawIcon(size) {
  const SS = 4; // 超采样
  const S = size * SS;
  const buf = Buffer.alloc(size * size * 4);
  const radius = S * 0.22;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // 形状判定（超采样坐标）
  const inRounded = (x, y) => {
    const cx = clamp(x, radius, S - radius);
    const cy = clamp(y, radius, S - radius);
    return Math.hypot(x - cx, y - cy) <= radius;
  };
  // 叶子：旋转椭圆
  const inLeaf = (x, y, cx, cy, rx, ry, deg) => {
    const a = (deg * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * Math.cos(a) + dy * Math.sin(a)) / rx;
    const v = (-dx * Math.sin(a) + dy * Math.cos(a)) / ry;
    return u * u + v * v <= 1;
  };

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const wx = px * SS + sx + 0.5;
          const wy = py * SS + sy + 0.5;
          if (inRounded(wx, wy)) {
            // 背景渐变：左上亮绿 → 右下深绿
            const t = (wx / S) * 0.55 + (wy / S) * 0.45;
            let cr = 34 + (21 - 34) * t;
            let cg = 197 + (128 - 197) * t;
            let cb = 94 + (83 - 94) * t;
            // 白色嫩芽：茎 + 左右两片叶子
            const stemX = S * 0.5 + (wy - S * 0.55) * 0.06; // 微弯茎
            const inStem = Math.abs(wx - stemX) < S * 0.035 && wy > S * 0.28 && wy < S * 0.78;
            const leafL = inLeaf(wx, wy, S * 0.375, S * 0.4, S * 0.165, S * 0.085, -38);
            const leafR = inLeaf(wx, wy, S * 0.635, S * 0.52, S * 0.185, S * 0.095, 32);
            const bud = inLeaf(wx, wy, S * 0.51, S * 0.27, S * 0.075, S * 0.1, 8);
            if (inStem || leafL || leafR || bud) {
              cr = 255;
              cg = 255;
              cb = 255;
            }
            r += cr;
            g += cg;
            b += cb;
            a += 255;
          }
        }
      }
      const n = SS * SS;
      const idx = (py * size + px) * 4;
      buf[idx] = Math.round(r / n);
      buf[idx + 1] = Math.round(g / n);
      buf[idx + 2] = Math.round(b / n);
      buf[idx + 3] = Math.round(a / n);
    }
  }
  return buf;
}

// ---------- PNG 编码 ----------
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(rgba, size) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- ICO 打包（PNG 条目） ----------
function encodeICO(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(entries.length, 4);
  const dirSize = 16 * entries.length;
  const dir = Buffer.alloc(dirSize);
  let offset = 6 + dirSize;
  const bufs = [];
  entries.forEach((e, i) => {
    const d = dir.subarray(i * 16, i * 16 + 16);
    d[0] = e.size >= 256 ? 0 : e.size;
    d[1] = e.size >= 256 ? 0 : e.size;
    d[2] = 0;
    d[3] = 0;
    d.writeUInt16LE(1, 4); // planes
    d.writeUInt16LE(32, 6); // bpp
    d.writeUInt32LE(e.png.length, 8);
    d.writeUInt32LE(offset, 12);
    offset += e.png.length;
    bufs.push(e.png);
  });
  return Buffer.concat([header, dir, ...bufs]);
}

// ---------- 主流程 ----------
const sizes = [16, 32, 48, 64, 128, 256];
const entries = [];
for (const size of sizes) {
  const rgba = drawIcon(size);
  const png = encodePNG(rgba, size);
  entries.push({ size, png });
}
const icon512 = encodePNG(drawIcon(512), 512);
fs.writeFileSync(path.join(outDir, 'icon.png'), icon512);
fs.writeFileSync(path.join(outDir, 'icon.ico'), encodeICO(entries));
console.log('已生成:', path.join(outDir, 'icon.png'), '与 icon.ico');
