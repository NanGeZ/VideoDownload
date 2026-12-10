/** 演示/测试数据一键载入（用于试用与验收演示） */
import type { Database } from 'better-sqlite3';
import { getDb, logOperation, nextPlantCode } from '../db';
import * as orders from './orders';
import * as live from './live';
import * as matching from './matching';
import type { AfterSale, LogisticsTicket, Shipment } from '../../shared/types';

export function seedDemoData(user: { id: number; username: string }): string {
  const db = getDb();
  const existing = db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number };
  if (existing.c > 0) throw new Error('当前已有业务数据，为避免重复不载入演示数据');

  // ---------- 商品与苗木 ----------
  const cat = db.prepare('SELECT id FROM categories ORDER BY id LIMIT 1').get() as { id: number };
  const products: { name: string; variety: string; price: number; spec: string }[] = [
    { name: '造型黑松', variety: '黑松', price: 1280, spec: '高度150-180cm' },
    { name: '精品罗汉松', variety: '罗汉松', price: 860, spec: '高度120-150cm' },
    { name: '日本红枫', variety: '红枫', price: 420, spec: '地径4-5cm' },
    { name: '丛生紫薇', variety: '紫薇', price: 260, spec: '冠幅80-100cm' },
    { name: '桂花树', variety: '金桂', price: 560, spec: '地径6-8cm' },
  ];
  const productIds: number[] = [];
  for (const p of products) {
    const info = db
      .prepare(
        `INSERT INTO products (code, name, category_id, variety, spec, price, description) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(`SP${String(productIds.length + 1).padStart(5, '0')}`, p.name, cat.id, p.variety, p.spec, p.price, '演示数据');
    productIds.push(Number(info.lastInsertRowid));
  }

  const plantIds: number[] = [];
  for (let i = 0; i < 12; i++) {
    const pid = productIds[i % productIds.length];
    const info = db
      .prepare(
        `INSERT INTO plants (code, product_id, height, crown_width, purchase_price, batch_no, location, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'in_stock')`
      )
      .run(nextPlantCode(), pid, 120 + i * 8, 60 + i * 5, 100 + i * 30, `B2026${String((i % 3) + 1).padStart(2, '0')}`, `${(i % 3) + 1}号棚-${(i % 10) + 1}位`);
    plantIds.push(Number(info.lastInsertRowid));
    db.prepare(
      `INSERT INTO inventory_logs (plant_id, product_id, type, before_status, after_status, operator_id, operator_name, ref_type, note)
       VALUES (?, ?, 'in', '', 'in_stock', ?, ?, 'seed', '演示数据入库')`
    ).run(plantIds[i], pid, user.id, user.username);
  }
  const plantCode = (i: number) => db.prepare('SELECT code FROM plants WHERE id = ?').get(plantIds[i]) as { code: string };

  // ---------- 直播场次与一物一拍 ----------
  const s1 = live.saveSession(db, { live_date: '2026-12-08', host: '主播小苗', controller: '场控阿强', note: '晚间精品场' }, user);
  const s2 = live.saveSession(db, { live_date: '2026-12-09', host: '主播青松', controller: '场控小林', note: '清仓特惠场' }, user);

  const dealIds: number[] = [];
  const dealData = [
    { s: s1, p: 0, nick: '松树迷老王', tail: '6721', price: 1280, t: '2026-12-08 20:15:00' },
    { s: s1, p: 1, nick: '庭院设计师', tail: '3388', price: 860, t: '2026-12-08 20:42:00' },
    { s: s1, p: 2, nick: '红枫控', tail: '9012', price: 420, t: '2026-12-08 21:05:00' },
    { s: s2, p: 3, nick: '花园主理人', tail: '4455', price: 260, t: '2026-12-09 19:30:00' },
    { s: s2, p: 4, nick: '桂花飘香', tail: '7788', price: 560, t: '2026-12-09 20:00:00' },
    { s: s2, p: 5, nick: '绿植批发商', tail: '2211', price: 1180, t: '2026-12-09 20:25:00' },
  ];
  for (const d of dealData) {
    const did = live.saveDeal(
      db,
      {
        session_id: d.s,
        plant_code: plantCode(d.p).code,
        buyer_nickname: d.nick,
        buyer_phone_tail: d.tail,
        price: d.price,
        deal_time: d.t,
        pay_status: 'paid',
        note: '直播一物一拍',
      },
      user
    );
    dealIds.push(did);
  }

  // ---------- 订单池（直播 + 橱窗） ----------
  const orderIds: number[] = [];
  const orderData = [
    { plat: 'DY202612080001', src: 'live' as const, nick: '松树迷老王', tail: '6721', recv: '王建国', phone: '13867216721', addr: '浙江省杭州市余杭区良渚文化村 12-3', amount: 1280, prod: '造型黑松 x1', status: 'pending_ship' as const },
    { plat: 'DY202612080002', src: 'live' as const, nick: '庭院设计师', tail: '3388', recv: '李静', phone: '13933883388', addr: '江苏省南京市玄武区中山路 88 号', amount: 860, prod: '精品罗汉松 x1', status: 'pending_ship' as const },
    { plat: 'DY202612080003', src: 'live' as const, nick: '红枫控', tail: '9012', recv: '陈晓', phone: '13790129012', addr: '上海市浦东新区世纪大道 200 号', amount: 420, prod: '日本红枫 x1', status: 'pending_check' as const },
    { plat: 'DY202612090001', src: 'live' as const, nick: '花园主理人', tail: '4455', recv: '赵敏', phone: '13644554455', addr: '广东省深圳市南山区科技园南路 5 号', amount: 260, prod: '丛生紫薇 x1', status: 'pending_check' as const },
    { plat: 'SC202612090001', src: 'shop_window' as const, nick: '园林工程商', tail: '5566', recv: '孙工', phone: '13555665566', addr: '山东省青岛市市南区香港中路 12 号', amount: 560, prod: '桂花树 x1', status: 'pending_ship' as const },
    { plat: 'SC202612090002', src: 'shop_window' as const, nick: '阳台党', tail: '8899', recv: '周颖', phone: '13488998899', addr: '四川省成都市武侯区天府大道 600 号', amount: 420, prod: '日本红枫 x1', status: 'delivered' as const },
  ];
  for (const o of orderData) {
    const oid = orders.saveOrder(
      db,
      {
        platform_order_no: o.plat,
        source: o.src,
        buyer_nickname: o.nick,
        phone_tail: o.tail,
        receiver: o.recv,
        receiver_phone: o.phone,
        receiver_address: o.addr,
        total_amount: o.amount,
        pay_status: 'paid',
        status: o.status,
        check_status: o.status === 'pending_check' ? 'unchecked' : 'checked',
        platform_created_at: '2026-12-09 12:00:00',
        items: [{ product_name: o.prod.split(' x')[0], unit_price: o.amount, quantity: 1 }],
      },
      user
    );
    orderIds.push(oid);
  }
  orders.setCheckStatus(db, [orderIds[0], orderIds[1], orderIds[4], orderIds[5]], 'checked', user);

  // ---------- 订单匹配（3 笔确认 + 1 笔待确认） ----------
  matching.matchDeal(db, { deal_id: dealIds[0], order_id: orderIds[0], basis: '昵称一致+尾号一致+金额一致，人工核实', confirm: true }, user);
  matching.matchDeal(db, { deal_id: dealIds[1], order_id: orderIds[1], basis: '昵称一致+金额一致，人工核实', confirm: true }, user);
  matching.matchDeal(db, { deal_id: dealIds[2], order_id: orderIds[2], basis: '买家微信确认，昵称+尾号核对', confirm: true }, user);
  matching.matchDeal(db, { deal_id: dealIds[3], order_id: orderIds[3], basis: '尾号一致+金额一致，待二次核实买家身份', confirm: false }, user);

  // ---------- 发货与物流 ----------
  const shipments: Shipment[] = [];
  const shipData = [
    { oid: orderIds[5], courier: '顺丰速运', tracking: 'SF1234567890', status: 'delivered' as const, ev: '已签收' },
    { oid: orderIds[0], courier: '中通快递', tracking: 'ZT9876543210', status: 'in_transit' as const, ev: '运输中-杭州转运中心' },
    { oid: orderIds[1], courier: '圆通速递', tracking: 'YT5566778899', status: 'pending_pickup' as const, ev: '等待揽收' },
  ];
  for (const s of shipData) {
    db.prepare(
      `INSERT INTO shipments (order_id, courier, tracking_no, receiver, shipped_at, ship_status, last_event, created_by)
       SELECT id, ?, ?, receiver, '2026-12-09 18:00:00', ?, ?, ? FROM orders WHERE id = ?`
    ).run(s.courier, s.tracking, s.status, s.ev, user.id, s.oid);
    const sh = db.prepare('SELECT * FROM shipments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(s.oid) as Shipment;
    shipments.push(sh);
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(s.status === 'delivered' ? 'delivered' : s.status === 'in_transit' ? 'in_transit' : 'pending_pickup', s.oid);
    db.prepare(
      `INSERT INTO logistics_events (shipment_id, event_time, status, description, recorded_by) VALUES (?, '2026-12-09 18:00:00', ?, ?, ?)`
    ).run(sh.id, s.status, s.ev, user.id);
  }

  // ---------- 物流异常工单 ----------
  db.prepare(
    `INSERT INTO logistics_tickets (ticket_no, order_id, shipment_id, tracking_no, exception_type, branch, contact, contact_phone, communications, solution, follow_up_time, status, created_by)
     VALUES ('YC202612090001', ?, ?, 'YT5566778899', 'not_picked_up', '圆通南京玄武网点', '网点客服 王女士', '025-88886666', ?, '催促揽收，超24小时改派顺丰', '2026-12-10 12:00:00', 'processing', ?)`
  ).run(orderIds[1], shipments[2].id, JSON.stringify([{ time: '2026-12-09 20:00:00', content: '电话联系网点，反馈揽收员明日上门', by: '物流-小刘' }]), user.id);

  // ---------- 售后 ----------
  db.prepare(
    `INSERT INTO after_sales (aftersale_no, order_id, type, description, refund_amount, reship_records, records, status, created_by)
     VALUES ('SH202612100001', ?, 'damaged', '到货后主枝折断，买家提供照片凭证', 0, ?, ?, 'processing', ?)`
  ).run(
    orderIds[5],
    JSON.stringify([{ time: '2026-12-10 10:00:00', content: '补发同规格日本红枫一棵', tracking_no: 'SF1111222233', by: '售后-小周' }]),
    JSON.stringify([{ time: '2026-12-10 09:30:00', content: '买家反馈破损，已登记并核实照片', by: '售后-小周' }]),
    user.id
  );
  db.prepare("UPDATE orders SET status = 'after_sale' WHERE id = ?").run(orderIds[5]);

  logOperation(user.id, user.username, '系统', '载入演示数据', '', '商品/苗木/直播/订单/匹配/物流/售后演示数据');
  return '演示数据载入完成';
}
