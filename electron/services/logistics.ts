/** 物流管理业务逻辑（人工维护模式：不接入物流查询 API，轨迹由人工录入） */
import type { Database } from 'better-sqlite3';
import { nextTicketNo, nowStr, parseJson, logOperation } from '../db';
import type {
  ExceptionType,
  LogisticsEvent,
  LogisticsTicket,
  Paged,
  ShipStatus,
  Shipment,
  TicketStatus,
} from '../../shared/types';
import { SHIP_STATUS_LABEL } from '../../shared/types';
import type { OpUser } from './warehouse';

export interface ShipmentRow extends Shipment {
  receiver_phone: string;
}

export interface ShipmentListQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  courier?: string;
  ship_status?: ShipStatus | '';
}

export interface ShipmentInput {
  id?: number;
  order_id: number;
  courier: string;
  tracking_no?: string;
}

export interface ShipmentImportResult {
  imported: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

export interface EventInput {
  shipment_id: number;
  event_time?: string;
  status?: string;
  description: string;
  location?: string;
}

export interface TicketListQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: TicketStatus | '';
}

export interface TicketInput {
  id?: number;
  shipment_id?: number | null;
  order_id?: number | null;
  tracking_no?: string;
  exception_type: ExceptionType;
  branch?: string;
  contact?: string;
  contact_phone?: string;
  solution?: string;
  follow_up_time?: string;
  status?: TicketStatus;
  result?: string;
  /** 追加的沟通记录（服务端补全时间与操作人） */
  communications?: { time?: string; content: string }[];
}

/** datetime-local 输入（2026-12-10T09:30）统一成 'YYYY-MM-DD HH:mm:ss' */
function normalizeTime(v: string | undefined | null): string {
  const s = String(v ?? '').trim();
  if (!s) return '';
  const t = s.replace('T', ' ');
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
}

function mapShipment(r: any): ShipmentRow {
  return { ...(r as Shipment), receiver_phone: r.receiver_phone ?? '' };
}

// ---------- 运单列表 / 录入 ----------

export function listShipments(db: Database, q: ShipmentListQuery): Paged<ShipmentRow> {
  const where: string[] = [];
  const params: any[] = [];
  if (q.keyword?.trim()) {
    where.push('(o.order_no LIKE ? OR s.tracking_no LIKE ? OR s.receiver LIKE ? OR o.receiver_phone LIKE ?)');
    const kw = `%${q.keyword.trim()}%`;
    params.push(kw, kw, kw, kw);
  }
  if (q.courier) {
    where.push('s.courier = ?');
    params.push(q.courier);
  }
  if (q.ship_status) {
    where.push('s.ship_status = ?');
    params.push(q.ship_status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM shipments s JOIN orders o ON o.id = s.order_id ${whereSql}`).get(...params) as {
      c: number;
    }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const page = q.page ?? 1;
  const rows = db
    .prepare(
      `SELECT s.*, o.order_no, o.receiver_phone
       FROM shipments s JOIN orders o ON o.id = s.order_id
       ${whereSql} ORDER BY s.id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize) as any[];
  return { list: rows.map(mapShipment), total, page, pageSize };
}

/** 手动录入/修改物流单（运单号全局唯一，重复录入报错） */
export function saveShipment(db: Database, input: ShipmentInput, user: OpUser): number {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(input.order_id) as any;
  if (!order) throw new Error('关联订单不存在');
  const courier = String(input.courier ?? '').trim();
  const trackingNo = String(input.tracking_no ?? '').trim();
  if (!courier) throw new Error('请选择快递公司');
  if (trackingNo) {
    const dup = db
      .prepare('SELECT s.id, o.order_no FROM shipments s JOIN orders o ON o.id = s.order_id WHERE s.tracking_no = ?')
      .get(trackingNo) as any;
    if (dup && dup.id !== (input.id ?? -1)) {
      throw new Error(`运单号 ${trackingNo} 已存在于订单 ${dup.order_no}，不允许重复录入`);
    }
  }

  const now = nowStr();
  let id = input.id ?? 0;
  db.transaction(() => {
    if (input.id) {
      db.prepare('UPDATE shipments SET courier = ?, tracking_no = ?, last_updated_at = ?, updated_at = ? WHERE id = ?').run(
        courier,
        trackingNo,
        now,
        now,
        input.id
      );
    } else {
      const info = db
        .prepare(
          `INSERT INTO shipments (order_id, courier, tracking_no, receiver, shipped_at, ship_status, last_event, last_updated_at, created_by, updated_at)
           VALUES (?, ?, ?, ?, ?, 'pending_pickup', '', ?, ?, ?)`
        )
        .run(input.order_id, courier, trackingNo, order.receiver ?? '', now, now, user.id, now);
      id = Number(info.lastInsertRowid);
    }
  })();
  logOperation(
    user.id,
    user.username,
    '物流',
    input.id ? '修改物流单' : '录入物流单',
    order.order_no,
    `快递 ${courier}，运单 ${trackingNo || '待补录'}`
  );
  return id;
}

function pickCell(row: Record<string, any>, keys: string[]): string {
  for (const k of keys) {
    const found = Object.keys(row).find((rk) => String(rk).replace(/\s/g, '') === k);
    if (found && row[found] !== undefined && String(row[found]).trim() !== '') return String(row[found]).trim();
  }
  return '';
}

/** Excel 批量导入物流单号（列：内部订单编号 / 快递公司 / 运单号，按 order_no 匹配） */
export function batchImportShipments(db: Database, rows: Record<string, any>[], user: OpUser): ShipmentImportResult {
  const result: ShipmentImportResult = { imported: 0, updated: 0, skipped: 0, errors: [] };
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    try {
      const orderNo = pickCell(row, ['内部订单编号', '订单编号', '订单号', 'order_no']);
      const courier = pickCell(row, ['快递公司', '快递', 'courier']);
      const trackingNo = pickCell(row, ['运单号', '物流单号', 'tracking_no']);
      if (!orderNo) throw new Error('缺少内部订单编号');
      if (!trackingNo) throw new Error('缺少运单号');
      const order = db.prepare('SELECT id, receiver FROM orders WHERE order_no = ?').get(orderNo) as any;
      if (!order) throw new Error(`内部订单编号 ${orderNo} 不存在`);
      if (seen.has(trackingNo)) {
        result.skipped++;
        return;
      }
      const dup = db
        .prepare('SELECT s.id, o.order_no FROM shipments s JOIN orders o ON o.id = s.order_id WHERE s.tracking_no = ?')
        .get(trackingNo) as any;
      if (dup && dup.order_no !== orderNo) throw new Error(`运单号 ${trackingNo} 已被订单 ${dup.order_no} 使用，不允许重复`);
      seen.add(trackingNo);

      const now = nowStr();
      db.transaction(() => {
        const exist = db.prepare('SELECT id FROM shipments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(order.id) as any;
        if (exist) {
          db.prepare('UPDATE shipments SET courier = ?, tracking_no = ?, last_updated_at = ?, updated_at = ? WHERE id = ?').run(
            courier,
            trackingNo,
            now,
            now,
            exist.id
          );
          result.updated++;
        } else {
          db.prepare(
            `INSERT INTO shipments (order_id, courier, tracking_no, receiver, shipped_at, ship_status, last_event, last_updated_at, created_by, updated_at)
             VALUES (?, ?, ?, ?, ?, 'pending_pickup', '', ?, ?, ?)`
          ).run(order.id, courier, trackingNo, order.receiver ?? '', now, now, user.id, now);
          result.imported++;
        }
      })();
    } catch (err: any) {
      result.errors.push({ row: index + 2, message: err?.message ?? String(err) });
    }
  });
  logOperation(
    user.id,
    user.username,
    '物流',
    '批量导入物流单号',
    '',
    `新增 ${result.imported} 条，更新 ${result.updated} 条，跳过 ${result.skipped} 条，失败 ${result.errors.length} 条`
  );
  return result;
}

// ---------- 物流轨迹（人工录入） ----------

export function listEvents(db: Database, shipmentId: number): LogisticsEvent[] {
  return db
    .prepare(
      `SELECT e.*, COALESCE(u.display_name, u.username, '') AS recorded_by_name
       FROM logistics_events e LEFT JOIN users u ON u.id = e.recorded_by
       WHERE e.shipment_id = ? ORDER BY e.event_time DESC, e.id DESC`
    )
    .all(shipmentId) as LogisticsEvent[];
}

/** 人工录入物流事件，并刷新运单的最新轨迹摘要 */
export function addEvent(db: Database, input: EventInput, user: OpUser): number {
  const shipment = db
    .prepare('SELECT s.*, o.order_no FROM shipments s JOIN orders o ON o.id = s.order_id WHERE s.id = ?')
    .get(input.shipment_id) as any;
  if (!shipment) throw new Error('物流记录不存在');
  const description = String(input.description ?? '').trim();
  if (!description) throw new Error('请填写轨迹描述');
  const eventTime = normalizeTime(input.event_time) || nowStr();
  const status = String(input.status ?? '').trim();
  const location = String(input.location ?? '').trim();

  const now = nowStr();
  let id = 0;
  db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO logistics_events (shipment_id, event_time, status, description, location, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(input.shipment_id, eventTime, status, description, location, user.id);
    id = Number(info.lastInsertRowid);
    db.prepare('UPDATE shipments SET last_event = ?, last_updated_at = ?, updated_at = ? WHERE id = ?').run(description, now, now, input.shipment_id);
  })();
  logOperation(
    user.id,
    user.username,
    '物流',
    '人工录入物流轨迹',
    `${shipment.order_no}${shipment.tracking_no ? ' / ' + shipment.tracking_no : ''}`,
    description
  );
  return id;
}

/** 更新物流状态（人工维护），同步订单状态：in_transit / delivered */
export function setShipStatus(db: Database, id: number, status: ShipStatus, user: OpUser): void {
  const valid: ShipStatus[] = ['pending_pickup', 'in_transit', 'delivered', 'exception', 'returned'];
  if (!valid.includes(status)) throw new Error('无效的物流状态');
  const shipment = db
    .prepare('SELECT s.*, o.order_no FROM shipments s JOIN orders o ON o.id = s.order_id WHERE s.id = ?')
    .get(id) as any;
  if (!shipment) throw new Error('物流记录不存在');

  const now = nowStr();
  db.transaction(() => {
    db.prepare('UPDATE shipments SET ship_status = ?, last_updated_at = ?, updated_at = ? WHERE id = ?').run(status, now, now, id);
    if (status === 'in_transit' || status === 'delivered') {
      db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(status, now, shipment.order_id);
    }
  })();
  logOperation(
    user.id,
    user.username,
    '物流',
    '更新物流状态',
    `${shipment.order_no}${shipment.tracking_no ? ' / ' + shipment.tracking_no : ''}`,
    `物流状态变更为 ${SHIP_STATUS_LABEL[status]}`
  );
}

// ---------- 异常工单 ----------

function mapTicket(r: any): LogisticsTicket {
  return {
    ...(r as LogisticsTicket),
    order_no: r.order_no ?? '',
    communications: parseJson<{ time: string; content: string; by: string }[]>(r.communications, []),
    overdue: Number(r.overdue ?? 0),
  };
}

export function listTickets(db: Database, q: TicketListQuery): Paged<LogisticsTicket> {
  const where: string[] = [];
  const params: any[] = [];
  if (q.status) {
    where.push('tk.status = ?');
    params.push(q.status);
  }
  if (q.keyword?.trim()) {
    where.push('(tk.ticket_no LIKE ? OR o.order_no LIKE ? OR tk.tracking_no LIKE ? OR tk.contact LIKE ? OR tk.branch LIKE ?)');
    const kw = `%${q.keyword.trim()}%`;
    params.push(kw, kw, kw, kw, kw);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM logistics_tickets tk LEFT JOIN orders o ON o.id = tk.order_id ${whereSql}`).get(
      ...params
    ) as { c: number }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const page = q.page ?? 1;
  const rows = db
    .prepare(
      `SELECT tk.*, o.order_no,
              CASE WHEN tk.follow_up_time != '' AND tk.status != 'closed' AND tk.follow_up_time < datetime('now','localtime')
                   THEN 1 ELSE 0 END AS overdue
       FROM logistics_tickets tk LEFT JOIN orders o ON o.id = tk.order_id
       ${whereSql} ORDER BY tk.id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize) as any[];
  return { list: rows.map(mapTicket), total, page, pageSize };
}

export function saveTicket(db: Database, input: TicketInput, user: OpUser): number {
  const appendComms = (input.communications ?? [])
    .filter((c) => String(c?.content ?? '').trim())
    .map((c) => ({
      time: normalizeTime(c.time) || nowStr(),
      content: String(c.content).trim(),
      by: user.display_name || user.username,
    }));

  const exceptionType = String(input.exception_type ?? '').trim() as ExceptionType;
  if (!exceptionType) throw new Error('请选择异常类型');
  const followUp = normalizeTime(input.follow_up_time);
  const now = nowStr();

  if (input.id) {
    const old = db.prepare('SELECT * FROM logistics_tickets WHERE id = ?').get(input.id) as any;
    if (!old) throw new Error('工单不存在');
    const merged = [...parseJson<{ time: string; content: string; by: string }[]>(old.communications, []), ...appendComms];
    const status = (String(input.status ?? old.status) as TicketStatus) || 'open';
    db.transaction(() => {
      db.prepare(
        `UPDATE logistics_tickets SET shipment_id = ?, order_id = ?, tracking_no = ?, exception_type = ?, branch = ?,
         contact = ?, contact_phone = ?, communications = ?, solution = ?, follow_up_time = ?, status = ?, result = ?,
         closed_at = ?, updated_at = ? WHERE id = ?`
      ).run(
        input.shipment_id ?? old.shipment_id ?? null,
        input.order_id ?? old.order_id ?? null,
        String(input.tracking_no ?? old.tracking_no ?? '').trim(),
        exceptionType,
        String(input.branch ?? old.branch ?? ''),
        String(input.contact ?? old.contact ?? ''),
        String(input.contact_phone ?? old.contact_phone ?? ''),
        JSON.stringify(merged),
        String(input.solution ?? old.solution ?? ''),
        followUp || old.follow_up_time || '',
        status,
        String(input.result ?? old.result ?? ''),
        status === 'closed' ? old.closed_at || now : null,
        now,
        input.id
      );
    })();
    logOperation(user.id, user.username, '物流', '编辑异常工单', old.ticket_no, `异常类型 ${exceptionType}`);
    return input.id;
  }

  // 新建：可从物流记录一键创建（带 shipment_id），自动带出订单与运单号
  let orderId = input.order_id ?? null;
  let trackingNo = String(input.tracking_no ?? '').trim();
  if (input.shipment_id) {
    const shipment = db.prepare('SELECT * FROM shipments WHERE id = ?').get(input.shipment_id) as any;
    if (!shipment) throw new Error('关联物流记录不存在');
    orderId = orderId ?? shipment.order_id;
    if (!trackingNo) trackingNo = shipment.tracking_no ?? '';
  }
  if (!orderId && !input.shipment_id) throw new Error('请关联订单或物流记录');
  const status = input.status ?? 'open';

  let id = 0;
  db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO logistics_tickets (ticket_no, order_id, shipment_id, tracking_no, exception_type, branch, contact,
         contact_phone, communications, solution, follow_up_time, status, result, created_by, created_at, updated_at, closed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        nextTicketNo(),
        orderId,
        input.shipment_id ?? null,
        trackingNo,
        exceptionType,
        String(input.branch ?? ''),
        String(input.contact ?? ''),
        String(input.contact_phone ?? ''),
        JSON.stringify(appendComms),
        String(input.solution ?? ''),
        followUp,
        status,
        String(input.result ?? ''),
        user.id,
        now,
        now,
        status === 'closed' ? now : null
      );
    id = Number(info.lastInsertRowid);
  })();
  logOperation(user.id, user.username, '物流', '创建异常工单', `工单 #${id}`, `异常类型 ${exceptionType}`);
  return id;
}

/** 关闭工单（记录最终结果与关闭时间） */
export function closeTicket(db: Database, id: number, result: string, user: OpUser): void {
  const ticket = db.prepare('SELECT * FROM logistics_tickets WHERE id = ?').get(id) as any;
  if (!ticket) throw new Error('工单不存在');
  if (ticket.status === 'closed') throw new Error('该工单已关闭');
  const now = nowStr();
  db.transaction(() => {
    db.prepare("UPDATE logistics_tickets SET status = 'closed', result = ?, closed_at = ?, updated_at = ? WHERE id = ?").run(
      String(result ?? '').trim() || ticket.result || '',
      now,
      now,
      id
    );
  })();
  logOperation(user.id, user.username, '物流', '关闭异常工单', ticket.ticket_no, String(result ?? ''));
}
