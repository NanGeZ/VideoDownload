/** SQLite 连接与公共数据访问工具 */
import Database from 'better-sqlite3';
import type { Database as DB } from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { initSchema } from './schema';

let db: DB | null = null;
let dataDir = '';

export function getDataDir(): string {
  return dataDir;
}

export function openDatabase(userDataDir: string): DB {
  if (db) return db;
  dataDir = userDataDir;
  const dbDir = path.join(userDataDir, 'data');
  fs.mkdirSync(dbDir, { recursive: true });
  const dbPath = path.join(dbDir, 'app.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initSchema(db);
  return db;
}

export function getDb(): DB {
  if (!db) throw new Error('数据库尚未初始化');
  return db;
}

export function closeDatabase(): void {
  if (db) {
    try {
      db.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      /* ignore */
    }
    db.close();
    db = null;
  }
}

// ---------- 设置 ----------
export function getSetting(key: string, fallback = ''): string {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now','localtime'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .run(key, value);
}

// ---------- 编号生成 ----------
/**
 * 按规则生成编号。
 * 规则示例：order_code_rule = 'MY{yyyyMMdd}{:04d}'，plant_code_rule = 'FM{:05d}'
 */
export function nextNo(seqName: string, rule?: string): string {
  const database = getDb();
  const seq = database.transaction((): number => {
    database.prepare('INSERT OR IGNORE INTO sequences (name, value) VALUES (?, 0)').run(seqName);
    database.prepare('UPDATE sequences SET value = value + 1 WHERE name = ?').run(seqName);
    const row = database.prepare('SELECT value FROM sequences WHERE name = ?').get(seqName) as { value: number };
    return row.value;
  });
  const n = seq();
  const pattern = rule ?? '';
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const MM = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}${MM}${dd}`;
  return pattern.replace(/\{yyyyMMdd\}/g, dateStr).replace(/\{:0(\d+)d\}/g, (_m, w) => String(n).padStart(Number(w), '0'));
}

export function nextOrderNo(): string {
  return nextNo('order', getSetting('order_code_rule', 'MY{yyyyMMdd}{:04d}'));
}
export function nextPlantCode(): string {
  return nextNo('plant', getSetting('plant_code_rule', 'FM{:05d}'));
}
export function nextDealNo(): string {
  return nextNo('deal', 'DJ{yyyyMMdd}{:04d}');
}
export function nextSessionNo(): string {
  return nextNo('session', 'ZB{yyyyMMdd}{:03d}');
}
export function nextPickingNo(): string {
  return nextNo('picking', 'JH{yyyyMMdd}{:04d}');
}
export function nextTicketNo(): string {
  return nextNo('ticket', 'YC{yyyyMMdd}{:04d}');
}
export function nextAfterSaleNo(): string {
  return nextNo('aftersale', 'SH{yyyyMMdd}{:04d}');
}

// ---------- 操作日志 ----------
export function logOperation(
  userId: number,
  username: string,
  module: string,
  action: string,
  target = '',
  detail = ''
): void {
  getDb()
    .prepare(
      'INSERT INTO operation_logs (user_id, username, module, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(userId, username, module, action, target, detail);
}

// ---------- 工具 ----------
export function nowStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function parseJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/** 手机号脱敏：138****1234 */
export function maskPhone(phone: string): string {
  if (!phone) return '';
  if (phone.length <= 4) return phone;
  if (phone.length <= 7) return `${phone.slice(0, 3)}****`;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}
