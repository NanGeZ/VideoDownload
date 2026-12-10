/** 仓库拣货业务逻辑（纯数据层，不依赖 electron） */
import type { Database } from 'better-sqlite3';
import { nextPickingNo, nowStr, parseJson, logOperation } from '../db';
import type { Paged, PickingStatus, PickingTask } from '../../shared/types';

export interface OpUser {
  id: number;
  username: string;
  display_name?: string;
}

/** 待拣货订单明细行（orders.status='pending_ship' 且未生成拣货任务） */
export interface PendingItemRow {
  order_id: number;
  order_no: string;
  order_item_id: number;
  product_name: string;
  plant_code: string;
  plant_id: number | null;
  quantity: number;
  receiver: string;
  receiver_phone: string;
  created_at: string;
  images: string[];
}

export interface PickingTaskRow extends PickingTask {
  receiver_phone: string;
}

export interface TaskListQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: PickingStatus | '';
}

export interface TaskListResult extends Paged<PickingTaskRow> {
  counts: Record<string, number>;
}

export interface ShipInput {
  orderIds: number[];
  courier: string;
  trackingNo?: string;
}

/** 苗木图片优先，无则回退商品图片 */
function taskImages(plantImages: string | null | undefined, productImages: string | null | undefined): string[] {
  const p = parseJson<string[]>(plantImages ?? '', []);
  if (p.length > 0) return p;
  return parseJson<string[]>(productImages ?? '', []);
}

function mapTask(r: any): PickingTaskRow {
  return {
    ...(r as PickingTask),
    receiver_phone: r.receiver_phone ?? '',
    images: parseJson<string[]>(r.images, []),
    package_images: parseJson<string[]>(r.package_images, []),
    picked_by_name: r.picked_by_name ?? '',
    packed_by_name: r.packed_by_name ?? '',
  };
}

/** 待拣货列表：待发货订单中尚未生成拣货任务的明细 */
export function listPendingItems(db: Database, q: { keyword?: string }): PendingItemRow[] {
  const where: string[] = ["o.status = 'pending_ship'", 'NOT EXISTS (SELECT 1 FROM picking_tasks t WHERE t.order_item_id = oi.id)'];
  const params: any[] = [];
  if (q.keyword?.trim()) {
    where.push('(o.order_no LIKE ? OR o.receiver LIKE ? OR o.receiver_phone LIKE ? OR oi.product_name LIKE ? OR oi.plant_code LIKE ?)');
    const kw = `%${q.keyword.trim()}%`;
    params.push(kw, kw, kw, kw, kw);
  }
  const rows = db
    .prepare(
      `SELECT o.id AS order_id, o.order_no, o.receiver, o.receiver_phone, o.created_at AS order_created_at,
              oi.id AS order_item_id, oi.product_name, oi.plant_code, oi.plant_id, oi.quantity,
              COALESCE(p.images, '') AS plant_images, COALESCE(pr.images, '') AS product_images
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN plants p ON p.id = oi.plant_id
       LEFT JOIN products pr ON pr.id = oi.product_id
       WHERE ${where.join(' AND ')}
       ORDER BY o.id, oi.id`
    )
    .all(...params) as any[];
  return rows.map((r) => ({
    order_id: r.order_id,
    order_no: r.order_no,
    order_item_id: r.order_item_id,
    product_name: r.product_name,
    plant_code: r.plant_code,
    plant_id: r.plant_id,
    quantity: r.quantity,
    receiver: r.receiver,
    receiver_phone: r.receiver_phone,
    created_at: r.order_created_at,
    images: taskImages(r.plant_images, r.product_images),
  }));
}

/** 批量生成拣货任务：每个订单明细一条独立任务 */
export function generateTasks(db: Database, orderItemIds: number[], user: OpUser): number {
  const ids = [...new Set((orderItemIds ?? []).filter((x) => Number.isInteger(x) && x > 0))];
  if (ids.length === 0) throw new Error('请勾选需要生成拣货任务的订单明细');

  const run = db.transaction(() => {
    for (const id of ids) {
      const item = db
        .prepare(
          `SELECT oi.*, o.order_no, o.status AS order_status, COALESCE(p.images, '') AS plant_images, COALESCE(pr.images, '') AS product_images
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
           LEFT JOIN plants p ON p.id = oi.plant_id
           LEFT JOIN products pr ON pr.id = oi.product_id
           WHERE oi.id = ?`
        )
        .get(id) as any;
      if (!item) throw new Error(`订单明细 #${id} 不存在`);
      if (item.order_status !== 'pending_ship') {
        throw new Error(`订单 ${item.order_no} 当前不是待发货状态，不能生成拣货任务`);
      }
      const exists = db.prepare('SELECT id FROM picking_tasks WHERE order_item_id = ?').get(id) as { id: number } | undefined;
      if (exists) throw new Error(`订单 ${item.order_no} 的该明细已生成拣货任务，请勿重复生成`);
      db.prepare(
        `INSERT INTO picking_tasks (task_no, order_id, order_item_id, plant_id, plant_code, product_name, receiver, quantity, images, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      ).run(
        nextPickingNo(),
        item.order_id,
        id,
        item.plant_id ?? null,
        item.plant_code ?? '',
        item.product_name ?? '',
        item.receiver ?? '',
        item.quantity ?? 1,
        JSON.stringify(taskImages(item.plant_images, item.product_images))
      );
    }
    return ids.length;
  });
  const count = run();
  logOperation(user.id, user.username, '仓库', '生成拣货任务', `${count} 条任务`, '');
  return count;
}

/** 拣货任务列表（含各状态计数） */
export function listTasks(db: Database, q: TaskListQuery): TaskListResult {
  const where: string[] = [];
  const params: any[] = [];
  if (q.status) {
    where.push('t.status = ?');
    params.push(q.status);
  }
  if (q.keyword?.trim()) {
    where.push('(o.order_no LIKE ? OR t.task_no LIKE ? OR t.plant_code LIKE ? OR t.product_name LIKE ? OR t.receiver LIKE ?)');
    const kw = `%${q.keyword.trim()}%`;
    params.push(kw, kw, kw, kw, kw);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM picking_tasks t JOIN orders o ON o.id = t.order_id ${whereSql}`).get(...params) as {
      c: number;
    }
  ).c;
  const pageSize = q.pageSize ?? 10;
  const page = q.page ?? 1;
  const rows = db
    .prepare(
      `SELECT t.*, o.order_no, o.receiver_phone,
              COALESCE(u1.display_name, u1.username, '') AS picked_by_name,
              COALESCE(u2.display_name, u2.username, '') AS packed_by_name
       FROM picking_tasks t
       JOIN orders o ON o.id = t.order_id
       LEFT JOIN users u1 ON u1.id = t.picked_by
       LEFT JOIN users u2 ON u2.id = t.packed_by
       ${whereSql}
       ORDER BY t.id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize) as any[];

  const counts: Record<string, number> = { pending: 0, picked: 0, packed: 0, shipped: 0 };
  for (const r of db.prepare('SELECT status, COUNT(*) AS c FROM picking_tasks GROUP BY status').all() as {
    status: string;
    c: number;
  }[]) {
    counts[r.status] = r.c;
  }
  return { list: rows.map(mapTask), total, page, pageSize, counts };
}

/** 拣货确认：扫描/输入的苗木编号必须与任务 plant_code 完全一致，不一致拦截并记录日志 */
export function confirmPick(db: Database, taskId: number, scannedCode: string, user: OpUser): void {
  const task = db.prepare('SELECT * FROM picking_tasks WHERE id = ?').get(taskId) as any;
  if (!task) throw new Error('拣货任务不存在');
  if (task.status === 'shipped') throw new Error('该任务已发货，不能重复拣货确认');
  if (task.status !== 'pending') throw new Error('该任务已完成拣货确认');

  const code = String(scannedCode ?? '').trim();
  if (!code) throw new Error('请输入或扫描苗木编号');
  if (code !== task.plant_code) {
    // 与任务不一致（含任务未绑定苗木编号）一律拦截并记录日志
    const expected = task.plant_code || '未绑定苗木编号';
    logOperation(
      user.id,
      user.username,
      '仓库',
      '错误拣货拦截',
      task.task_no,
      `任务要求苗木 ${expected}，实际扫描「${code}」，已拦截`
    );
    throw new Error(`错误拣货拦截：苗木编号与任务不一致（任务要求 ${expected}，实际扫描 ${code}），已记录拦截日志`);
  }

  const now = nowStr();
  db.transaction(() => {
    db.prepare("UPDATE picking_tasks SET status = 'picked', picked_by = ?, picked_at = ?, updated_at = ? WHERE id = ?").run(
      user.id,
      now,
      now,
      taskId
    );
    if (task.plant_id) {
      db.prepare("UPDATE plants SET status = 'to_ship', updated_at = ? WHERE id = ?").run(now, task.plant_id);
    }
  })();
  logOperation(user.id, user.username, '仓库', '拣货确认', task.task_no, `苗木 ${task.plant_code} 核验通过`);
}

/** 包装登记：包装照片、打包人员（当前用户）、备注 */
export function packTask(
  db: Database,
  taskId: number,
  packageImages: string[],
  note: string,
  user: OpUser
): void {
  const task = db.prepare('SELECT * FROM picking_tasks WHERE id = ?').get(taskId) as any;
  if (!task) throw new Error('拣货任务不存在');
  if (task.status === 'pending') throw new Error('请先完成拣货确认，再进行包装登记');
  if (task.status === 'shipped') throw new Error('该任务已发货，不能修改包装登记');

  const now = nowStr();
  db.transaction(() => {
    db.prepare(
      `UPDATE picking_tasks SET status = 'packed', package_images = ?, note = ?, packed_by = ?, packed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(JSON.stringify(packageImages ?? []), String(note ?? ''), user.id, now, now, taskId);
  })();
  logOperation(user.id, user.username, '仓库', '包装登记', task.task_no, `打包人员 ${user.display_name || user.username}`);
}

/**
 * 订单级发货：同一订单的所有拣货任务一起置 'shipped'，每个订单独立创建/复用 shipments 记录，
 * orders.status -> 'pending_pickup'，plants.status -> 'shipped' 并写 inventory_logs。
 */
export function shipOrders(db: Database, input: ShipInput, user: OpUser): { orders: string[] } {
  const orderIds = [...new Set((input.orderIds ?? []).filter((x) => Number.isInteger(x) && x > 0))];
  if (orderIds.length === 0) throw new Error('请选择要发货的订单');
  const courier = String(input.courier ?? '').trim();
  if (!courier) throw new Error('请选择快递公司');
  const trackingNo = String(input.trackingNo ?? '').trim();
  if (trackingNo && orderIds.length > 1) {
    throw new Error('多个订单不能共用同一运单号，请逐单发货录入运单号（运单号可后补，也可在物流管理中补录）');
  }

  const shippedOrders: string[] = [];
  db.transaction(() => {
    for (const orderId of orderIds) {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
      if (!order) throw new Error(`订单 #${orderId} 不存在`);
      if (order.status === 'cancelled' || order.status === 'refunded') {
        throw new Error(`订单 ${order.order_no} 已取消或退款，不能发货`);
      }
      const tasks = db.prepare('SELECT * FROM picking_tasks WHERE order_id = ?').all(orderId) as any[];
      if (tasks.length === 0) throw new Error(`订单 ${order.order_no} 尚未生成拣货任务，不能发货`);
      const unfinished = tasks.filter((t) => t.status === 'pending');
      if (unfinished.length > 0) {
        throw new Error(`订单 ${order.order_no} 尚有 ${unfinished.length} 条拣货任务未完成拣货确认，不能发货`);
      }
      const unshipped = tasks.filter((t) => t.status !== 'shipped');
      if (unshipped.length === 0) throw new Error(`订单 ${order.order_no} 已发货，请勿重复操作`);

      // 运单号全局唯一
      if (trackingNo) {
        const dup = db
          .prepare('SELECT s.id, o.order_no FROM shipments s JOIN orders o ON o.id = s.order_id WHERE s.tracking_no = ? AND s.order_id != ?')
          .get(trackingNo, orderId) as any;
        if (dup) throw new Error(`运单号 ${trackingNo} 已被订单 ${dup.order_no} 使用，不允许重复`);
      }

      const now = nowStr();
      const existing = db.prepare('SELECT * FROM shipments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(orderId) as any;
      let shipmentId: number;
      if (existing && existing.tracking_no) {
        // 订单已有运单号：复用原运单记录
        db.prepare(
          "UPDATE shipments SET courier = ?, shipped_at = ?, ship_status = 'pending_pickup', last_updated_at = ?, updated_at = ? WHERE id = ?"
        ).run(courier, now, now, now, existing.id);
        shipmentId = existing.id;
      } else if (existing) {
        db.prepare(
          'UPDATE shipments SET courier = ?, tracking_no = ?, shipped_at = ?, ship_status = ?, last_updated_at = ?, updated_at = ? WHERE id = ?'
        ).run(courier, trackingNo, now, 'pending_pickup', now, now, existing.id);
        shipmentId = existing.id;
      } else {
        const info = db
          .prepare(
            `INSERT INTO shipments (order_id, courier, tracking_no, receiver, shipped_at, ship_status, last_event, last_updated_at, created_by, updated_at)
             VALUES (?, ?, ?, ?, ?, 'pending_pickup', '', ?, ?, ?)`
          )
          .run(orderId, courier, trackingNo, order.receiver ?? '', now, now, user.id, now);
        shipmentId = Number(info.lastInsertRowid);
      }

      db.prepare("UPDATE picking_tasks SET status = 'shipped', updated_at = ? WHERE order_id = ? AND status != 'shipped'").run(now, orderId);

      for (const t of tasks) {
        if (!t.plant_id) continue;
        const plant = db.prepare('SELECT id, product_id, status FROM plants WHERE id = ?').get(t.plant_id) as any;
        if (!plant) continue;
        db.prepare("UPDATE plants SET status = 'shipped', updated_at = ? WHERE id = ?").run(now, t.plant_id);
        db.prepare(
          `INSERT INTO inventory_logs (plant_id, product_id, type, before_status, after_status, operator_id, operator_name, ref_type, ref_id, note)
           VALUES (?, ?, 'out', ?, 'shipped', ?, ?, 'shipment', ?, ?)`
        ).run(t.plant_id, plant.product_id, plant.status, user.id, user.display_name || user.username, shipmentId, `订单 ${order.order_no} 发货`);
      }

      db.prepare("UPDATE orders SET status = 'pending_pickup', updated_at = ? WHERE id = ?").run(now, orderId);
      shippedOrders.push(order.order_no);
    }
  })();
  logOperation(
    user.id,
    user.username,
    '仓库',
    '发货确认',
    shippedOrders.join('、'),
    `快递 ${courier}，运单 ${trackingNo || '待补录'}`
  );
  return { orders: shippedOrders };
}

/** 导出拣货任务为 Excel 行数据 */
export function tasksToExportRows(db: Database, q: TaskListQuery): Record<string, any>[] {
  const { list } = listTasks(db, { ...q, page: 1, pageSize: 100000 });
  return list.map((t) => ({
    拣货任务号: t.task_no,
    订单编号: t.order_no,
    苗木编号: t.plant_code,
    商品名称: t.product_name,
    数量: t.quantity,
    收件人: t.receiver,
    收货电话: t.receiver_phone,
    任务状态: t.status,
    拣货人: t.picked_by_name,
    拣货时间: t.picked_at ?? '',
    打包人: t.packed_by_name,
    打包时间: t.packed_at ?? '',
    备注: t.note,
    创建时间: t.created_at,
  }));
}
