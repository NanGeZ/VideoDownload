/**
 * 核心业务规则自动化测试（验收标准 1-5、10、11）
 * 运行：npx vitest run
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, closeDatabase, getDb, getDataDir } from '../electron/db';
import * as orders from '../electron/services/orders';
import * as live from '../electron/services/live';
import * as matching from '../electron/services/matching';
import { createBackup, restoreBackup, listBackups } from '../electron/services/backup';
import type { Database } from 'better-sqlite3';

const USER = { id: 1, username: 'admin' };
let tmp: string;
let db: Database;

function freshTmp() {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'maplerp-test-'));
  closeDatabase();
  db = openDatabase(tmp);
}

beforeEach(freshTmp);
afterEach(() => {
  closeDatabase();
  fs.rmSync(tmp, { recursive: true, force: true });
});

function createOrder(platformNo: string, plantId?: number, source: 'live' | 'shop_window' = 'shop_window') {
  return orders.saveOrder(
    db,
    {
      platform_order_no: platformNo,
      source,
      buyer_nickname: '买家' + platformNo,
      phone_tail: '1234',
      receiver: '张三',
      receiver_phone: '13800001234',
      receiver_address: '浙江省杭州市',
      total_amount: 100,
      pay_status: 'paid',
      items: [
        { product_name: '造型黑松', unit_price: 100, quantity: 1, plant_id: plantId ?? null, plant_code: plantId ? 'FM00001' : '' },
      ],
    },
    USER
  );
}

describe('订单管理', () => {
  it('创建订单生成内部编号，抖店订单号唯一', () => {
    const id1 = createOrder('DP001');
    expect(id1).toBeGreaterThan(0);
    expect(() => createOrder('DP001')).toThrowError(/已存在/);
  });

  it('验收3：重复导入订单不产生重复数据', () => {
    const rows = [
      { 抖店订单号: 'DP100', 收件人: '李四', 商品名称: '精品盆景', 商品数量: '1', 成交金额: '200' },
      { 抖店订单号: 'DP101', 收件人: '王五', 商品名称: '造型松', 商品数量: '2', 成交金额: '400' },
      { 抖店订单号: 'DP102', 收件人: '赵六', 商品名称: '花灌木', 商品数量: '1', 成交金额: '80' },
    ];
    const r1 = orders.importOrders(db, rows, USER);
    expect(r1.imported).toBe(3);
    expect(r1.skipped).toBe(0);
    const r2 = orders.importOrders(db, rows, USER);
    expect(r2.imported).toBe(0);
    expect(r2.skipped).toBe(3);
    expect(r2.duplicates).toContain('DP100');
    const total = (db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number }).c;
    expect(total).toBe(3);
  });

  it('导入缺少必填字段时逐行报错', () => {
    const r = orders.importOrders(db, [{ 抖店订单号: '', 收件人: 'x', 商品名称: 'y' }], USER);
    expect(r.imported).toBe(0);
    expect(r.errors.length).toBe(1);
  });

  it('验收5：橱窗订单独立进入订单池', () => {
    createOrder('DP200', undefined, 'shop_window');
    const list = orders.listOrders(db, { source: 'shop_window' });
    expect(list.total).toBe(1);
    expect(list.list[0].source).toBe('shop_window');
  });

  it('删除草稿限制：已核对/非待核对订单不可删', () => {
    const id = createOrder('DP300');
    orders.setCheckStatus(db, [id], 'checked', USER);
    expect(() => orders.deleteOrder(db, id, USER)).toThrowError(/草稿/);
    orders.setCheckStatus(db, [id], 'unchecked', USER);
    orders.deleteOrder(db, id, USER);
    expect(orders.listOrders(db, {}).total).toBe(0);
  });
});

describe('直播一物一拍与匹配', () => {
  function setupDeal(plantCode = 'FM00001') {
    const sid = live.saveSession(db, { live_date: '2026-12-10', host: '主播小苗', controller: '场控A' }, USER);
    const plant = db.prepare("SELECT id FROM plants WHERE code = ?").get(plantCode) as { id: number } | undefined;
    const did = live.saveDeal(
      db,
      {
        session_id: sid,
        plant_code: plantCode,
        buyer_nickname: '松树迷',
        buyer_phone_tail: '1234',
        price: 100,
        deal_time: '2026-12-10 20:00:00',
        pay_status: 'paid',
      },
      USER
    );
    return { sid, did, plantId: plant?.id ?? null };
  }

  function createPlant(code: string) {
    db.prepare(`INSERT OR IGNORE INTO categories (name, sort) VALUES ('测试分类', 0)`).run();
    db.prepare(
      `INSERT INTO products (code, name, category_id, price) VALUES ('SP00001', '造型黑松', (SELECT id FROM categories LIMIT 1), 100)`
    ).run();
    const p = db
      .prepare(`INSERT INTO plants (code, product_id, status) VALUES (?, (SELECT id FROM products LIMIT 1), 'in_stock')`)
      .run(code);
    return Number(p.lastInsertRowid);
  }

  it('验收1：创建直播场次并录入一物一拍记录', () => {
    const { sid, did } = setupDeal();
    expect(sid).toBeGreaterThan(0);
    expect(did).toBeGreaterThan(0);
    const deals = live.listDeals(db, {});
    expect(deals.total).toBe(1);
    expect(deals.list[0].plant_code).toBe('FM00001');
  });

  it('同一棵苗不允许重复成交', () => {
    setupDeal();
    const sid2 = live.saveSession(db, { live_date: '2026-12-11', host: '主播小苗', controller: '' }, USER);
    expect(() =>
      live.saveDeal(db, { session_id: sid2, plant_code: 'FM00001', buyer_nickname: 'x', buyer_phone_tail: '', price: 99, deal_time: '', pay_status: 'paid' }, USER)
    ).toThrowError(/已有一物一拍记录/);
  });

  it('验收2：直播成交与抖店正式订单匹配', () => {
    const plantId = createPlant('FM00001');
    const { did } = setupDeal();
    const oid = createOrder('DP500', plantId, 'live');
    const matchId = matching.matchDeal(db, { deal_id: did, order_id: oid, basis: '昵称+尾号+金额人工核实', confirm: true }, USER);
    expect(matchId).toBeGreaterThan(0);
    const detail = orders.getOrderDetail(db, oid);
    expect(detail.matches.length).toBe(1);
    expect(detail.items[0].plant_id).toBe(plantId);
  });

  it('验收4：同一棵苗不能分配给两个有效订单', () => {
    const plantId = createPlant('FM00001');
    createOrder('DP600', plantId);
    expect(() => createOrder('DP601', plantId)).toThrowError(/不能重复分配/);
    // 取消订单后释放占用
    const id1 = (db.prepare("SELECT id FROM orders WHERE platform_order_no = 'DP600'").get() as { id: number }).id;
    orders.setOrderStatus(db, id1, 'cancelled', undefined, USER);
    expect(() => createOrder('DP601', plantId)).not.toThrow();
  });

  it('一条成交记录只能匹配一个订单，且不允许仅凭尾号自动确认', () => {
    const plantId = createPlant('FM00001');
    const { did } = setupDeal();
    const oid1 = createOrder('DP700', plantId, 'live');
    const oid2 = createOrder('DP701', undefined, 'live');
    matching.matchDeal(db, { deal_id: did, order_id: oid1, basis: '人工核实', confirm: false }, USER);
    expect(() => matching.matchDeal(db, { deal_id: did, order_id: oid2, basis: '人工核实', confirm: true }, USER)).toThrowError(/已关联/);
    // 待确认状态进入待核实列表
    const review = matching.pendingReview(db);
    expect(review.matches.length).toBe(1);
    // 建议仅是建议：suggestions 中弱匹配标注尾号辅助提示
    const suggestions = matching.suggestMatches(db);
    for (const s of suggestions) {
      if (s.level === 'weak') expect(s.basis).toMatch(/尾号/);
    }
  });

  it('已发货订单不允许解除匹配；未发货可解除并释放苗木', () => {
    const plantId = createPlant('FM00001');
    const { did } = setupDeal();
    const oid = createOrder('DP800', plantId, 'live');
    const mid = matching.matchDeal(db, { deal_id: did, order_id: oid, basis: '人工核实', confirm: true }, USER);
    orders.setOrderStatus(db, oid, 'pending_pickup', undefined, USER);
    expect(() => matching.unmatch(db, mid, USER)).toThrowError(/已发货/);
    orders.setOrderStatus(db, oid, 'pending_ship', undefined, USER);
    matching.unmatch(db, mid, USER);
    const plant = db.prepare('SELECT status FROM plants WHERE id = ?').get(plantId) as { status: string };
    expect(plant.status).toBe('in_stock');
  });
});

describe('数据持久化与备份恢复', () => {
  it('验收10：关闭并重新打开数据库后数据依然存在（模拟重启）', () => {
    createOrder('DP900');
    closeDatabase(); // 模拟关闭软件
    db = openDatabase(tmp); // 模拟重启
    expect(orders.listOrders(db, {}).total).toBe(1);
  });

  it('验收11：备份包含数据库与图片，恢复后数据完整', () => {
    // 造数据 + 图片附件
    createOrder('DP950');
    const uploads = path.join(getDataDir(), 'uploads');
    fs.mkdirSync(uploads, { recursive: true });
    fs.writeFileSync(path.join(uploads, 'test.png'), Buffer.from([1, 2, 3]));

    const backup = createBackup('manual');
    expect(fs.existsSync(path.join(backup.path, 'app.db'))).toBe(true);
    expect(fs.existsSync(path.join(backup.path, 'uploads', 'test.png'))).toBe(true);
    expect(listBackups().length).toBe(1);

    // 破坏当前数据后恢复
    db.prepare('DELETE FROM orders').run();
    fs.rmSync(path.join(uploads, 'test.png'));
    restoreBackup(backup.path);
    db = getDb(); // 恢复后连接已重建

    expect(orders.listOrders(db, {}).total).toBe(1);
    expect(fs.existsSync(path.join(uploads, 'test.png'))).toBe(true);
    // 恢复前自动备份当前数据库（防意外覆盖，pre-restore-* 目录）
    const backupRoot = path.dirname(backup.path);
    const names = fs.readdirSync(backupRoot);
    expect(names.some((n) => n.startsWith('pre-restore-'))).toBe(true);
  });
});
