/** 售后管理业务逻辑（纯数据层，不依赖 electron） */
import type { Database } from 'better-sqlite3';
import { nextAfterSaleNo, nowStr, parseJson, logOperation } from '../db';
import type {
  AfterSale,
  AfterSaleStatus,
  AfterSaleType,
  OrderStatus,
  Paged,
} from '../../shared/types';
import { AFTER_SALE_TYPE_LABEL } from '../../shared/types';
import type { OpUser } from './warehouse';

export interface AfterSaleRow extends AfterSale {
  buyer_nickname: string;
  receiver: string;
  receiver_phone: string;
  order_status: OrderStatus | '';
}

export interface AfterSaleListQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  type?: AfterSaleType | '';
  status?: AfterSaleStatus | '';
}

export interface AfterSaleInput {
  id?: number;
  order_id: number;
  type: AfterSaleType;
  description: string;
  images?: string[];
  refund_amount?: number;
  status?: AfterSaleStatus;
}

export interface RecordInput {
  id: number;
  /** record=处理记录，reship=补发记录（含补发物流单号） */
  kind: 'record' | 'reship';
  content: string;
  tracking_no?: string;
}

export interface CloseInput {
  id: number;
  /** 关闭时若订单处于 after_sale：delivered=恢复已签收，refunded=置为已退款，keep=保持不变 */
  restore?: 'delivered' | 'refunded' | 'keep';
}

export interface CandidateOrder {
  id: number;
  order_no: string;
  platform_order_no: string;
  buyer_nickname: string;
  receiver: string;
  receiver_phone: string;
  status: OrderStatus;
  total_amount: number;
  created_at: string;
}

function mapAfterSale(r: any): AfterSaleRow {
  return {
    ...(r as AfterSale),
    images: parseJson<string[]>(r.images, []),
    reship_records: parseJson<AfterSale['reship_records']>(r.reship_records, []),
    records: parseJson<AfterSale['records']>(r.records, []),
    buyer_nickname: r.buyer_nickname ?? '',
    receiver: r.receiver ?? '',
    receiver_phone: r.receiver_phone ?? '',
    order_status: (r.order_status ?? '') as OrderStatus | '',
  };
}

/** 售后列表（关联原始订单信息） */
export function listAfterSales(db: Database, q: AfterSaleListQuery): Paged<AfterSaleRow> {
  const where: string[] = [];
  const params: any[] = [];
  if (q.keyword?.trim()) {
    where.push('(a.aftersale_no LIKE ? OR o.order_no LIKE ? OR a.description LIKE ? OR o.buyer_nickname LIKE ?)');
    const kw = `%${q.keyword.trim()}%`;
    params.push(kw, kw, kw, kw);
  }
  if (q.type) {
    where.push('a.type = ?');
    params.push(q.type);
  }
  if (q.status) {
    where.push('a.status = ?');
    params.push(q.status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM after_sales a JOIN orders o ON o.id = a.order_id ${whereSql}`).get(...params) as {
      c: number;
    }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const page = q.page ?? 1;
  const rows = db
    .prepare(
      `SELECT a.*, o.order_no, o.buyer_nickname, o.receiver, o.receiver_phone, o.status AS order_status
       FROM after_sales a JOIN orders o ON o.id = a.order_id
       ${whereSql} ORDER BY a.id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize) as any[];
  return { list: rows.map(mapAfterSale), total, page, pageSize };
}

/** 新建/编辑售后单（必须关联原始订单；新建时订单状态置 after_sale） */
export function saveAfterSale(db: Database, input: AfterSaleInput, user: OpUser): number {
  const orderId = Number(input.order_id ?? 0);
  if (!orderId) throw new Error('售后单必须关联原始订单才能保存');
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  if (!order) throw new Error('关联订单不存在');
  const type = String(input.type ?? '').trim() as AfterSaleType;
  if (!type || !AFTER_SALE_TYPE_LABEL[type]) throw new Error('请选择售后类型');
  const description = String(input.description ?? '').trim();
  if (!description) throw new Error('请填写问题描述');
  const now = nowStr();

  if (input.id) {
    const old = db.prepare('SELECT aftersale_no FROM after_sales WHERE id = ?').get(input.id) as any;
    if (!old) throw new Error('售后单不存在');
    db.transaction(() => {
      db.prepare(
        `UPDATE after_sales SET order_id = ?, type = ?, description = ?, images = ?, refund_amount = ?, status = ?, updated_at = ?
         WHERE id = ?`
      ).run(orderId, type, description, JSON.stringify(input.images ?? []), Number(input.refund_amount ?? 0), input.status ?? 'processing', now, input.id);
    })();
    logOperation(user.id, user.username, '售后', '编辑售后单', old.aftersale_no, `类型 ${AFTER_SALE_TYPE_LABEL[type]}`);
    return input.id;
  }

  let id = 0;
  db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO after_sales (aftersale_no, order_id, type, description, images, refund_amount, reship_records, records, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, '[]', '[]', ?, ?, ?, ?)`
      )
      .run(
        nextAfterSaleNo(),
        orderId,
        type,
        description,
        JSON.stringify(input.images ?? []),
        Number(input.refund_amount ?? 0),
        input.status ?? 'processing',
        user.id,
        now,
        now
      );
    id = Number(info.lastInsertRowid);
    // 创建售后自动把关联订单置为售后处理中
    db.prepare("UPDATE orders SET status = 'after_sale', updated_at = ? WHERE id = ?").run(now, orderId);
  })();
  logOperation(user.id, user.username, '售后', '创建售后单', `售后 #${id}`, `关联订单 ${order.order_no}，类型 ${AFTER_SALE_TYPE_LABEL[type]}`);
  return id;
}

/** 追加处理记录 / 补发记录（JSON 数组追加），返回最新记录 */
export function addRecord(
  db: Database,
  input: RecordInput,
  user: OpUser
): { records: AfterSale['records']; reship_records: AfterSale['reship_records'] } {
  const item = db.prepare('SELECT * FROM after_sales WHERE id = ?').get(input.id) as any;
  if (!item) throw new Error('售后单不存在');
  const content = String(input.content ?? '').trim();
  if (!content) throw new Error('请填写记录内容');
  const by = user.display_name || user.username;
  const time = nowStr();

  const records = parseJson<AfterSale['records']>(item.records, []);
  const reshipRecords = parseJson<AfterSale['reship_records']>(item.reship_records, []);
  if (input.kind === 'reship') {
    reshipRecords.push({ time, content, tracking_no: String(input.tracking_no ?? '').trim(), by });
  } else {
    records.push({ time, content, by });
  }

  db.transaction(() => {
    db.prepare('UPDATE after_sales SET records = ?, reship_records = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(records),
      JSON.stringify(reshipRecords),
      time,
      input.id
    );
  })();
  logOperation(
    user.id,
    user.username,
    '售后',
    input.kind === 'reship' ? '登记补发记录' : '添加处理记录',
    item.aftersale_no,
    input.kind === 'reship' && input.tracking_no ? `${content}（补发单号 ${input.tracking_no}）` : content
  );
  return { records, reship_records: reshipRecords };
}

/** 关闭售后单；若订单仍处于 after_sale，可选择恢复已签收或置为已退款 */
export function closeAfterSale(db: Database, input: CloseInput, user: OpUser): void {
  const item = db.prepare('SELECT * FROM after_sales WHERE id = ?').get(input.id) as any;
  if (!item) throw new Error('售后单不存在');
  if (item.status === 'closed') throw new Error('该售后单已关闭');
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(item.order_id) as any;
  const restore = input.restore ?? 'keep';
  const now = nowStr();

  db.transaction(() => {
    db.prepare("UPDATE after_sales SET status = 'closed', updated_at = ? WHERE id = ?").run(now, input.id);
    if (order && order.status === 'after_sale' && restore !== 'keep') {
      db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(restore, now, order.id);
    }
  })();
  const restoreLabel =
    restore === 'delivered' ? '订单恢复为已签收' : restore === 'refunded' ? '订单置为已退款' : '订单状态保持不变';
  logOperation(user.id, user.username, '售后', '关闭售后单', item.aftersale_no, restoreLabel);
}

/** 售后关联订单候选（按订单号/买家搜索） */
export function candidateOrders(db: Database, keyword?: string): CandidateOrder[] {
  const kw = `%${String(keyword ?? '').trim()}%`;
  return db
    .prepare(
      `SELECT id, order_no, platform_order_no, buyer_nickname, receiver, receiver_phone, status, total_amount, created_at
       FROM orders
       WHERE ? = '%%' OR order_no LIKE ? OR buyer_nickname LIKE ? OR platform_order_no LIKE ?
       ORDER BY id DESC LIMIT 20`
    )
    .all(kw, kw, kw, kw) as CandidateOrder[];
}
