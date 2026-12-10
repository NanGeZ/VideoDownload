/** 订单核心业务逻辑（纯数据层，便于自动化测试） */
import type { Database } from 'better-sqlite3';
import {
  nextOrderNo,
  nowStr,
  parseJson,
  logOperation,
  getSetting,
} from '../db';
import type {
  Order,
  OrderDetail,
  OrderItem,
  OrderMatch,
  OrderSource,
  OrderStatus,
  CheckStatus,
  PayStatus,
  Paged,
  Plant,
  Shipment,
} from '../../shared/types';

export interface OrderListQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: OrderStatus | '';
  source?: OrderSource | '';
  check_status?: CheckStatus | '';
  pay_status?: PayStatus | '';
  date_from?: string;
  date_to?: string;
}

export interface OrderInput {
  id?: number;
  platform_order_no?: string;
  source: OrderSource;
  buyer_nickname: string;
  phone_tail: string;
  receiver: string;
  receiver_phone: string;
  receiver_address: string;
  total_amount: number;
  pay_status: PayStatus;
  check_status?: CheckStatus;
  status?: OrderStatus;
  remark?: string;
  platform_created_at?: string;
  items: {
    id?: number;
    product_id?: number | null;
    product_name: string;
    product_code?: string;
    spec?: string;
    unit_price: number;
    quantity: number;
    plant_id?: number | null;
    plant_code?: string;
  }[];
}

function itemsSummary(items: OrderInput['items']): string {
  return items.map((i) => `${i.product_name} x${i.quantity}`).join('；');
}

/** 校验苗木分配：同一棵苗不能分配给两个有效订单 */
function assertPlantAssignable(db: Database, plantId: number | number[], exceptOrderId?: number): void {
  const ids = Array.isArray(plantId) ? plantId : [plantId];
  const stmt = db.prepare(
    `SELECT oi.plant_id, oi.plant_code, o.order_no, o.status FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE oi.plant_id = ? AND o.status NOT IN ('cancelled','refunded') AND oi.order_id != ?`
  );
  for (const pid of ids) {
    if (!pid) continue;
    const row = stmt.get(pid, exceptOrderId ?? -1) as any;
    if (row) {
      throw new Error(`苗木 ${row.plant_code || `ID${pid}`} 已分配给订单 ${row.order_no}，不能重复分配`);
    }
  }
}

function syncPlantStatus(db: Database, plantId: number | null | undefined, status: string): void {
  if (!plantId) return;
  const plant = db.prepare('SELECT code, status FROM plants WHERE id = ?').get(plantId) as Plant | undefined;
  if (!plant) return;
  db.prepare("UPDATE plants SET status = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(status, plantId);
  db.prepare(
    `INSERT INTO inventory_logs (plant_id, product_id, type, before_status, after_status, operator_id, operator_name, ref_type, note)
     SELECT id, product_id, 'adjust', ?, ?, 0, '系统', 'order', '订单分配苗木' FROM plants WHERE id = ?`
  ).run(plant.status, status, plantId);
}

export function listOrders(db: Database, q: OrderListQuery): Paged<Order> {
  const where: string[] = [];
  const params: any[] = [];
  if (q.keyword) {
    where.push('(o.order_no LIKE ? OR o.platform_order_no LIKE ? OR o.buyer_nickname LIKE ? OR o.receiver LIKE ? OR o.receiver_phone LIKE ?)');
    const kw = `%${q.keyword}%`;
    params.push(kw, kw, kw, kw, kw);
  }
  if (q.status) {
    where.push('o.status = ?');
    params.push(q.status);
  }
  if (q.source) {
    where.push('o.source = ?');
    params.push(q.source);
  }
  if (q.check_status) {
    where.push('o.check_status = ?');
    params.push(q.check_status);
  }
  if (q.pay_status) {
    where.push('o.pay_status = ?');
    params.push(q.pay_status);
  }
  if (q.date_from) {
    where.push('o.created_at >= ?');
    params.push(q.date_from);
  }
  if (q.date_to) {
    where.push('o.created_at <= ?');
    params.push(q.date_to + ' 23:59:59');
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (db.prepare(`SELECT COUNT(*) AS c FROM orders o ${whereSql}`).get(...params) as { c: number }).c;
  const pageSize = q.pageSize ?? 20;
  const list = db
    .prepare(`SELECT o.* FROM orders o ${whereSql} ORDER BY o.id DESC LIMIT ? OFFSET ?`)
    .all(...params, pageSize, ((q.page ?? 1) - 1) * pageSize) as Order[];
  return { list, total, page: q.page ?? 1, pageSize };
}

export function getOrderDetail(db: Database, id: number): OrderDetail {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Order | undefined;
  if (!order) throw new Error('订单不存在');
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(id) as OrderItem[];
  const matches = db
    .prepare(
      `SELECT m.*, d.deal_no, d.buyer_nickname, d.price, o.order_no, d.plant_code
       FROM order_matches m JOIN live_deals d ON d.id = m.live_deal_id JOIN orders o ON o.id = m.order_id
       WHERE m.order_id = ? ORDER BY m.id DESC`
    )
    .all(id) as OrderMatch[];
  const shipments = db.prepare('SELECT * FROM shipments WHERE order_id = ? ORDER BY id DESC').all(id) as Shipment[];
  return { ...order, items, matches, shipments };
}

export function saveOrder(db: Database, input: OrderInput, user: { id: number; username: string }): number {
  if (!input.receiver?.trim()) throw new Error('收件人不能为空');
  if (!input.items || input.items.length === 0) throw new Error('订单商品不能为空');
  const plantIds = input.items.map((i) => i.plant_id).filter((x): x is number => !!x);

  const run = db.transaction(() => {
    assertPlantAssignable(db, plantIds, input.id);

    // 抖店订单号唯一（正式平台订单标识）
    if (input.platform_order_no?.trim()) {
      const dup = db
        .prepare('SELECT id, order_no FROM orders WHERE platform_order_no = ? AND id != ?')
        .get(input.platform_order_no.trim(), input.id ?? -1) as any;
      if (dup) throw new Error(`抖店订单号 ${input.platform_order_no} 已存在于订单 ${dup.order_no}，不允许重复`);
    }

    let orderId = input.id ?? 0;
    const summary = itemsSummary(input.items);
    const now = nowStr();
    if (input.id) {
      db.prepare(
        `UPDATE orders SET platform_order_no = ?, source = ?, buyer_nickname = ?, phone_tail = ?, receiver = ?,
         receiver_phone = ?, receiver_address = ?, product_summary = ?, total_amount = ?, pay_status = ?,
         check_status = ?, status = ?, remark = ?, platform_created_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        input.platform_order_no?.trim() ?? '', input.source, input.buyer_nickname ?? '', input.phone_tail ?? '',
        input.receiver.trim(), input.receiver_phone ?? '', input.receiver_address ?? '', summary,
        input.total_amount, input.pay_status, input.check_status ?? 'unchecked', input.status ?? 'pending_check',
        input.remark ?? '', input.platform_created_at ?? '', now, input.id
      );
      // 重建明细：释放旧的苗木分配，再按新明细分配
      const oldItems = db.prepare('SELECT plant_id FROM order_items WHERE order_id = ?').all(input.id) as { plant_id: number | null }[];
      db.prepare('DELETE FROM order_items WHERE order_id = ?').run(input.id);
      for (const old of oldItems) {
        if (old.plant_id && !plantIds.includes(old.plant_id)) syncPlantStatus(db, old.plant_id, 'in_stock');
      }
    } else {
      const info = db
        .prepare(
          `INSERT INTO orders (order_no, platform_order_no, source, buyer_nickname, phone_tail, receiver, receiver_phone,
           receiver_address, product_summary, total_amount, pay_status, check_status, status, remark, created_by, platform_created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          nextOrderNo(), input.platform_order_no?.trim() ?? '', input.source, input.buyer_nickname ?? '',
          input.phone_tail ?? '', input.receiver.trim(), input.receiver_phone ?? '', input.receiver_address ?? '',
          summary, input.total_amount, input.pay_status, input.check_status ?? 'unchecked',
          input.status ?? 'pending_check', input.remark ?? '', user.id, input.platform_created_at ?? ''
        );
      orderId = Number(info.lastInsertRowid);
    }

    const itemStmt = db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name, product_code, spec, unit_price, quantity, amount, plant_id, plant_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of input.items) {
      itemStmt.run(
        orderId, item.product_id ?? null, item.product_name, item.product_code ?? '', item.spec ?? '',
        item.unit_price, item.quantity, item.unit_price * item.quantity, item.plant_id ?? null, item.plant_code ?? ''
      );
      if (item.plant_id) syncPlantStatus(db, item.plant_id, 'locked');
    }
    return orderId;
  });
  const orderId = run();
  logOperation(user.id, user.username, '订单管理', input.id ? '编辑订单' : '新增订单', `订单ID ${orderId}`, '');
  return orderId;
}

export function deleteOrder(db: Database, id: number, user: { id: number; username: string }): void {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Order | undefined;
  if (!order) throw new Error('订单不存在');
  if (order.check_status === 'checked' || order.status !== 'pending_check') {
    throw new Error('仅允许删除未核对的草稿订单');
  }
  const shipped = db.prepare('SELECT COUNT(*) AS c FROM shipments WHERE order_id = ?').get(id) as { c: number };
  if (shipped.c > 0) throw new Error('订单已有发货记录，不能删除');
  db.transaction(() => {
    const items = db.prepare('SELECT plant_id FROM order_items WHERE order_id = ?').all(id) as { plant_id: number | null }[];
    for (const it of items) if (it.plant_id) syncPlantStatus(db, it.plant_id, 'in_stock');
    db.prepare('DELETE FROM order_matches WHERE order_id = ?').run(id);
    db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  })();
  logOperation(user.id, user.username, '订单管理', '删除订单草稿', order.order_no, '');
}

export function setOrderStatus(db: Database, id: number, status: OrderStatus, remark: string | undefined, user: { id: number; username: string }): void {
  const order = db.prepare('SELECT order_no FROM orders WHERE id = ?').get(id) as any;
  if (!order) throw new Error('订单不存在');
  db.transaction(() => {
    db.prepare("UPDATE orders SET status = ?, remark = COALESCE(?, remark), updated_at = datetime('now','localtime') WHERE id = ?").run(status, remark ?? null, id);
    // 订单取消/退款时释放苗木占用，允许苗木重新分配
    if (status === 'cancelled' || status === 'refunded') {
      const items = db.prepare('SELECT plant_id FROM order_items WHERE order_id = ? AND plant_id IS NOT NULL').all(id) as { plant_id: number }[];
      for (const it of items) {
        db.prepare('UPDATE order_items SET plant_id = NULL WHERE order_id = ? AND plant_id = ?').run(id, it.plant_id);
        syncPlantStatus(db, it.plant_id, 'in_stock');
      }
    }
  })();
  logOperation(user.id, user.username, '订单管理', '变更订单状态', order.order_no, `状态变更为 ${status}`);
}

export function setCheckStatus(db: Database, ids: number[], check: CheckStatus, user: { id: number; username: string }): void {
  const stmt = db.prepare("UPDATE orders SET check_status = ?, updated_at = datetime('now','localtime') WHERE id = ?");
  const tx = db.transaction(() => {
    for (const id of ids) stmt.run(check, id);
  });
  tx();
  logOperation(user.id, user.username, '订单管理', check === 'checked' ? '批量核对订单' : '取消订单核对', `${ids.length} 个订单`, '');
}

export interface ImportResult {
  imported: number;
  skipped: number;
  duplicates: string[];
  errors: { row: number; message: string }[];
}

/** Excel 批量导入订单，以抖店订单号去重 */
export function importOrders(db: Database, rows: Record<string, any>[], user: { id: number; username: string }): ImportResult {
  const result: ImportResult = { imported: 0, skipped: 0, duplicates: [], errors: [] };
  if (rows.length === 0) return result;

  const pick = (row: Record<string, any>, keys: string[]): string => {
    for (const k of keys) {
      const found = Object.keys(row).find((rk) => rk.replace(/\s/g, '') === k);
      if (found && row[found] !== undefined && String(row[found]).trim() !== '') return String(row[found]).trim();
    }
    return '';
  };

  const seen = new Set<string>();
  rows.forEach((row, index) => {
    try {
      const platformNo = pick(row, ['抖店订单号', '平台订单号', '订单号', 'platform_order_no']);
      const receiver = pick(row, ['收件人', '收货人', 'receiver']);
      const productName = pick(row, ['商品名称', '商品', 'product']);
      if (!platformNo) throw new Error('缺少抖店订单号');
      if (!receiver) throw new Error('缺少收件人');
      if (!productName) throw new Error('缺少商品名称');
      if (seen.has(platformNo)) {
        result.skipped++;
        result.duplicates.push(platformNo);
        return;
      }
      const exists = db.prepare('SELECT id FROM orders WHERE platform_order_no = ?').get(platformNo);
      if (exists) {
        result.skipped++;
        result.duplicates.push(platformNo);
        return;
      }
      seen.add(platformNo);

      const quantity = Number(pick(row, ['商品数量', '数量', 'quantity']) || '1') || 1;
      const amount = Number(pick(row, ['成交金额', '金额', '实付金额', 'amount']) || '0') || 0;
      const source = pick(row, ['订单来源', '来源']) === '直播一物一拍' ? 'live' : 'shop_window';
      const payRaw = pick(row, ['付款状态', '支付状态']);
      const pay_status: PayStatus = payRaw.includes('未付') ? 'unpaid' : payRaw.includes('退款') ? 'refunded' : 'paid';

      const run = db.transaction(() => {
        const info = db
          .prepare(
            `INSERT INTO orders (order_no, platform_order_no, source, buyer_nickname, phone_tail, receiver, receiver_phone,
             receiver_address, product_summary, total_amount, pay_status, check_status, status, remark, created_by, platform_created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unchecked', 'pending_check', ?, ?, ?)`
          )
          .run(
            nextOrderNo(), platformNo, source,
            pick(row, ['买家昵称', '买家', 'buyer']),
            pick(row, ['手机尾号', '买家手机尾号', '尾号']).slice(-4),
            receiver,
            pick(row, ['收货电话', '收货人电话', '电话', '手机']),
            pick(row, ['收货地址', '地址', '收件地址']),
            productName + (quantity > 1 ? ` x${quantity}` : ''),
            amount, pay_status,
            pick(row, ['备注', 'remark']),
            user.id,
            pick(row, ['创建时间', '下单时间', '付款时间'])
          );
        const orderId = Number(info.lastInsertRowid);
        db.prepare(
          `INSERT INTO order_items (order_id, product_name, unit_price, quantity, amount) VALUES (?, ?, ?, ?, ?)`
        ).run(orderId, productName, quantity ? amount / quantity : amount, quantity, amount);
      });
      run();
      result.imported++;
    } catch (err: any) {
      result.errors.push({ row: index + 2, message: err?.message ?? String(err) });
    }
  });

  logOperation(user.id, user.username, '订单管理', 'Excel导入订单', '', `导入 ${result.imported} 条，跳过重复 ${result.skipped} 条，失败 ${result.errors.length} 条`);
  return result;
}

export function ordersToExportRows(db: Database, q: OrderListQuery): Record<string, any>[] {
  const { list } = listOrders(db, { ...q, page: 1, pageSize: 100000 });
  return list.map((o) => ({
    内部订单编号: o.order_no,
    抖店订单号: o.platform_order_no,
    订单来源: o.source === 'live' ? '直播一物一拍' : '店铺橱窗',
    买家昵称: o.buyer_nickname,
    手机尾号: o.phone_tail,
    收件人: o.receiver,
    收货电话: o.receiver_phone,
    收货地址: o.receiver_address,
    商品信息: o.product_summary,
    成交金额: o.total_amount,
    付款状态: o.pay_status,
    核对状态: o.check_status === 'checked' ? '已核对' : '待核对',
    订单状态: o.status,
    创建时间: o.created_at,
    备注: o.remark,
  }));
}
