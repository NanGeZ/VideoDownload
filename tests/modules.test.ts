/**
 * 并行开发模块的集成验证测试：商品/苗木/库存状态机、统计口径
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, closeDatabase, getDb } from '../electron/db';
import * as inventory from '../electron/services/inventory';
import * as stats from '../electron/services/stats';
import type { Database } from 'better-sqlite3';

const USER = { id: 1, username: 'admin' };
let tmp: string;
let db: Database;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'maplerp-mod-'));
  closeDatabase();
  db = openDatabase(tmp);
});
afterEach(() => {
  closeDatabase();
  fs.rmSync(tmp, { recursive: true, force: true });
});

function makePlant(code: string, status = 'in_stock') {
  db.prepare(`INSERT OR IGNORE INTO categories (name, sort) VALUES ('分类', 0)`).run();
  db.prepare(
    `INSERT INTO products (code, name, category_id, price) VALUES ('SPX-' || ?, '测试商品', (SELECT id FROM categories LIMIT 1), 100)`
  ).run(code);
  const info = db
    .prepare(`INSERT INTO plants (code, product_id, status) VALUES (?, (SELECT id FROM products LIMIT 1), ?)`)
    .run(code, status);
  return Number(info.lastInsertRowid);
}

describe('库存状态机', () => {
  it('状态流转必须写库存流水', () => {
    const pid = makePlant('FM10001');
    inventory.adjustStock(db, { plant_id: pid, op: 'out', to_status: 'sold', note: '出库' }, USER);
    const logs = db.prepare('SELECT * FROM inventory_logs WHERE plant_id = ?').all(pid) as any[];
    expect(logs.length).toBeGreaterThanOrEqual(1);
    const plant = db.prepare('SELECT status FROM plants WHERE id = ?').get(pid) as { status: string };
    expect(plant.status).toBe('sold');
  });

  it('订单占用中的苗木禁止手工变更', () => {
    const pid = makePlant('FM10002', 'locked');
    expect(() => inventory.adjustStock(db, { plant_id: pid, op: 'adjust', to_status: 'waste', note: '' }, USER)).toThrow();
  });
});

describe('工作台统计', () => {
  it('dashboard 关键指标从本地数据实时计算', () => {
    const d = stats.getDashboard(db);
    expect(d.todayOrders).toBe(0);
    expect(d.trend7d.length).toBe(7);
    expect(d.stockTotal).toBe(0);
    makePlant('FM20001');
    const d2 = stats.getDashboard(db);
    expect(d2.stockTotal).toBe(1);
  });

  it('report 区间校验', () => {
    expect(() => stats.getReport(db, '2026-12-10', '2026-12-01')).toThrow();
    const r = stats.getReport(db, '2026-12-01', '2026-12-10');
    expect(r.daily.length).toBe(10);
    expect(r.summary.totalOrders).toBe(0);
  });
});
