/** 演示数据载入冒烟测试 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, closeDatabase, getDb } from '../electron/db';
import { seedDemoData } from '../electron/services/demo';
import type { Database } from 'better-sqlite3';

let tmp: string;
let db: Database;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'maplerp-demo-'));
  closeDatabase();
  db = openDatabase(tmp);
});
afterEach(() => {
  closeDatabase();
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('演示数据', () => {
  it('空库可载入，重复载入被拒绝', () => {
    const msg = seedDemoData({ id: 1, username: 'admin' });
    expect(msg).toContain('完成');
    expect((db.prepare('SELECT COUNT(*) AS c FROM orders').get() as any).c).toBeGreaterThan(0);
    expect((db.prepare('SELECT COUNT(*) AS c FROM live_deals').get() as any).c).toBe(6);
    expect((db.prepare('SELECT COUNT(*) AS c FROM plants').get() as any).c).toBe(12);
    expect((db.prepare('SELECT COUNT(*) AS c FROM shipments').get() as any).c).toBe(3);
    expect((db.prepare('SELECT COUNT(*) AS c FROM logistics_tickets').get() as any).c).toBe(1);
    expect((db.prepare('SELECT COUNT(*) AS c FROM after_sales').get() as any).c).toBe(1);
    expect(() => seedDemoData({ id: 1, username: 'admin' })).toThrowError(/已有业务数据/);
  });
});
