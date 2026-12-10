/**
 * 验收标准 6-9 集成测试：仓库拣货发货、物流运单与异常工单、售后补发
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, closeDatabase, getDb } from '../electron/db';
import * as orders from '../electron/services/orders';
import * as warehouse from '../electron/services/warehouse';
import * as logistics from '../electron/services/logistics';
import * as aftersales from '../electron/services/aftersales';
import type { Database } from 'better-sqlite3';

const USER = { id: 1, username: 'admin', display_name: '管理员' };
let tmp: string;
let db: Database;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'maplerp-int-'));
  closeDatabase();
  db = openDatabase(tmp);
  // 基础数据：分类 + 商品 + 苗木 + 待发货订单
  db.prepare(`INSERT INTO categories (name, sort) VALUES ('分类', 0)`).run();
  db.prepare(`INSERT INTO products (code, name, category_id, price) VALUES ('SP001', '造型黑松', (SELECT id FROM categories LIMIT 1), 100)`).run();
  db.prepare(`INSERT INTO plants (code, product_id, status) VALUES ('FM90001', (SELECT id FROM products LIMIT 1), 'in_stock')`).run();
});
afterEach(() => {
  closeDatabase();
  fs.rmSync(tmp, { recursive: true, force: true });
});

function makeOrder(platformNo: string) {
  const plant = db.prepare("SELECT id, code FROM plants WHERE code = 'FM90001'").get() as { id: number; code: string };
  return orders.saveOrder(
    db,
    {
      platform_order_no: platformNo,
      source: 'live',
      buyer_nickname: '买家A',
      phone_tail: '6721',
      receiver: '张三',
      receiver_phone: '13800006721',
      receiver_address: '杭州市',
      total_amount: 100,
      pay_status: 'paid',
      status: 'pending_ship',
      check_status: 'checked',
      items: [{ product_name: '造型黑松', unit_price: 100, quantity: 1, plant_id: plant.id, plant_code: plant.code }],
    },
    USER
  );
}

describe('验收6：仓库拣货出库', () => {
  it('生成拣货任务 → 错误拣货拦截 → 正确拣货 → 包装 → 发货', () => {
    const oid = makeOrder('DP1');
    const item = orders.getOrderDetail(db, oid).items[0];
    const n = warehouse.generateTasks(db, [item.id], USER);
    expect(n).toBe(1);

    const tasks = warehouse.listTasks(db, {});
    const task = tasks.list[0];
    expect(task.status).toBe('pending');

    // 错误拣货拦截
    expect(() => warehouse.confirmPick(db, task.id, 'FM99999', USER)).toThrowError(/拦截|不一致/);
    const logs = db.prepare("SELECT * FROM operation_logs WHERE action = '错误拣货拦截'").all();
    expect(logs.length).toBe(1);

    // 正确拣货
    warehouse.confirmPick(db, task.id, 'FM90001', USER);
    let t = warehouse.listTasks(db, { status: 'picked' });
    expect(t.list.length).toBe(1);
    const plant = db.prepare("SELECT status FROM plants WHERE code = 'FM90001'").get() as { status: string };
    expect(plant.status).toBe('to_ship');

    // 包装
    warehouse.packTask(db, task.id, ['uploads/pkg.png'], '缠膜加固', USER);
    t = warehouse.listTasks(db, { status: 'packed' });
    expect(t.list.length).toBe(1);

    // 发货（订单级独立发货记录）
    const r = warehouse.shipOrders(db, { orderIds: [oid], courier: '顺丰速运', trackingNo: 'SF0001' }, USER);
    expect(r.orders).toContain(orders.getOrderDetail(db, oid).order_no);
    const detail = orders.getOrderDetail(db, oid);
    expect(detail.status).toBe('pending_pickup');
    expect(detail.shipments.length).toBe(1);
    expect(detail.shipments[0].tracking_no).toBe('SF0001');
    const p2 = db.prepare("SELECT status FROM plants WHERE code = 'FM90001'").get() as { status: string };
    expect(p2.status).toBe('shipped');
  });

  it('同一运单号不允许重复录入', () => {
    const oid = makeOrder('DP2');
    warehouse.generateTasks(db, [orders.getOrderDetail(db, oid).items[0].id], USER);
    const task = warehouse.listTasks(db, {}).list[0];
    warehouse.confirmPick(db, task.id, 'FM90001', USER);
    warehouse.packTask(db, task.id, [], '', USER);
    warehouse.shipOrders(db, { orderIds: [oid], courier: '中通快递', trackingNo: 'ZT0001' }, USER);
    expect(() =>
      logistics.saveShipment(db, { order_id: oid, courier: '圆通速递', tracking_no: 'ZT0001' }, USER)
    ).toThrowError();
  });
});

describe('验收7-8：物流运单关联与异常工单', () => {
  it('运单关联订单、轨迹人工录入、异常工单创建/跟进/关闭', () => {
    const oid = makeOrder('DP3');
    const shipId = logistics.saveShipment(db, { order_id: oid, courier: '圆通速递', tracking_no: 'YT0001' }, USER);
    const list = logistics.listShipments(db, {});
    expect(list.total).toBe(1);
    expect(list.list[0].order_no).toBeTruthy();

    logistics.addEvent(db, { shipment_id: shipId, description: '到达杭州转运中心', location: '杭州', status: 'in_transit' }, USER);
    expect(logistics.listEvents(db, shipId).length).toBe(1);

    logistics.setShipStatus(db, shipId, 'in_transit', USER);
    const o = orders.getOrderDetail(db, oid);
    expect(o.status).toBe('in_transit');

    // 异常工单
    const tid = logistics.saveTicket(
      db,
      {
        shipment_id: shipId,
        order_id: oid,
        tracking_no: 'YT0001',
        exception_type: 'stuck',
        branch: '圆通杭州网点',
        contact: '王客服',
        follow_up_time: '2026-12-30 12:00:00',
        communications: [{ content: '电话催促' }],
      },
      USER
    );
    expect(tid).toBeGreaterThan(0);
    const tickets = logistics.listTickets(db, {});
    expect(tickets.total).toBe(1);
    logistics.closeTicket(db, tid, '已妥投', USER);
    const t2 = logistics.listTickets(db, { status: 'closed' });
    expect(t2.total).toBe(1);
  });
});

describe('验收9：售后补发关联原始订单', () => {
  it('售后必须关联订单，补发记录可登记运单号，关闭可恢复订单状态', () => {
    const oid = makeOrder('DP4');
    expect(() => aftersales.saveAfterSale(db, { order_id: 99999, type: 'damaged', description: 'x' }, USER)).toThrow();

    const sid = aftersales.saveAfterSale(db, { order_id: oid, type: 'damaged', description: '主枝折断', images: ['uploads/a.png'] }, USER);
    expect(orders.getOrderDetail(db, oid).status).toBe('after_sale');

    aftersales.addRecord(db, { id: sid, kind: 'reship', content: '补发同规格一棵', tracking_no: 'SF2222' }, USER);
    const row = aftersales.listAfterSales(db, {}).list[0];
    expect(row.order_id).toBe(oid);
    expect(row.reship_records.length).toBe(1);
    expect(row.reship_records[0].tracking_no).toBe('SF2222');

    aftersales.closeAfterSale(db, { id: sid, restore: 'delivered' }, USER);
    expect(orders.getOrderDetail(db, oid).status).toBe('delivered');
  });
});
