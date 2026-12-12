#!/usr/bin/env node
/**
 * 数据库备份脚本（本地开发 / SQLite）
 * 用法：npm run backup
 * 说明：SQLite 直接复制数据库文件；PostgreSQL 部署请使用 docker-compose 中的 backup 服务或 pg_dump。
 */
import { copyFile, mkdir, readdir, stat } from 'fs/promises';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'prisma', 'dev.db');
const BACKUP_DIR = path.join(process.cwd(), 'backups');
const KEEP_DAYS = 14;

try {
  await stat(DB_PATH);
} catch {
  console.error(`未找到数据库文件：${DB_PATH}`);
  process.exit(1);
}

await mkdir(BACKUP_DIR, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const target = path.join(BACKUP_DIR, `dev-${stamp}.db`);
await copyFile(DB_PATH, target);
console.log(`备份完成：${target}`);

// 清理超过 KEEP_DAYS 天的旧备份
const files = await readdir(BACKUP_DIR);
const cutoff = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
for (const f of files) {
  const fp = path.join(BACKUP_DIR, f);
  const s = await stat(fp);
  if (s.mtimeMs < cutoff) {
    await (await import('fs/promises')).unlink(fp);
    console.log(`已清理过期备份：${f}`);
  }
}
