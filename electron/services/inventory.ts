/** 库存业务逻辑：库存流水、库存操作（入库/出库/盘点/调整）、批量操作、统计与预警 */
import type { Database } from 'better-sqlite3';
import { getSetting, logOperation } from '../db';
import type { InventoryLog, InventoryLogType, Paged, PlantStatus } from '../../shared/types';
import { PLANT_STATUS_LABEL } from '../../shared/types';

export type AdjustOp = 'in' | 'out' | 'count' | 'adjust';

export const ADJUST_OP_LABEL: Record<AdjustOp, string> = {
  in: '入库',
  out: '出库',
  count: '盘点',
  adjust: '库存调整',
};

export const LOG_TYPE_LABEL: Record<InventoryLogType, string> = {
  in: '入库',
  out: '出库',
  adjust: '调整',
  count: '盘点',
  lock: '锁定',
  unlock: '解锁',
  return: '退回',
  waste: '损耗',
};

export interface LogRowInput {
  plant_id: number;
  product_id: number;
  type: InventoryLogType;
  before_status: PlantStatus | '';
  after_status: PlantStatus | '';
  operator_id: number;
  operator_name: string;
  ref_type?: string;
  ref_id?: number | null;
  note?: string;
}

/** 写入一条库存流水（所有状态变更必须经由本函数留痕） */
export function insertInventoryLog(db: Database, input: LogRowInput): void {
  db.prepare(
    `INSERT INTO inventory_logs (plant_id, product_id, type, before_status, after_status, operator_id, operator_name, ref_type, ref_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    input.plant_id,
    input.product_id,
    input.type,
    input.before_status,
    input.after_status,
    input.operator_id,
    input.operator_name,
    input.ref_type ?? 'manual',
    input.ref_id ?? null,
    input.note ?? ''
  );
}

export interface AdjustInput {
  plant_id?: number;
  plant_code?: string;
  op: AdjustOp;
  to_status: PlantStatus;
  note?: string;
  ref_type?: string;
  ref_id?: number;
}

export interface AdjustResult {
  plant_code: string;
  before_status: PlantStatus;
  after_status: PlantStatus;
  log_type: InventoryLogType;
}

export interface BatchAdjustInput {
  codes: string[];
  op: AdjustOp;
  to_status: PlantStatus;
  note?: string;
}

export interface BatchAdjustResult {
  total: number;
  success: number;
  failed: number;
  errors: { code: string; error: string }[];
}

const ORDER_HELD: PlantStatus[] = ['locked', 'to_ship'];
const STOCK_POOL: PlantStatus[] = ['in_stock', 'return_check', 'waste'];

function resolveLogType(op: AdjustOp, from: PlantStatus, to: PlantStatus): InventoryLogType {
  if (op === 'in') return from === 'sold' || from === 'shipped' ? 'return' : 'in';
  if (op === 'out') return 'out';
  if (op === 'count') return 'count';
  return to === 'waste' ? 'waste' : to === 'return_check' ? 'return' : 'adjust';
}

function assertTransition(from: PlantStatus, to: PlantStatus, op: AdjustOp): void {
  if (ORDER_HELD.includes(from)) {
    throw new Error(`苗木已分配给订单（当前状态：${PLANT_STATUS_LABEL[from]}），不能手工调整状态`);
  }
  if (to === 'locked' || to === 'to_ship') {
    throw new Error('已锁定/待发货状态由订单流程产生，不能手工设置');
  }
  if (op === 'out') {
    if (to !== 'sold') throw new Error('出库操作的目标状态必须为已售出');
    if (from !== 'in_stock') throw new Error('只有在库苗木才能出库');
    return;
  }
  if (op === 'in') {
    if (to !== 'in_stock') throw new Error('入库操作的目标状态必须为在库');
    if (from === 'in_stock') throw new Error('苗木已是在库状态，无需入库');
    if (from === 'waste') throw new Error('损耗苗木不能直接入库');
    return;
  }
  // 盘点/调整
  if (op === 'count' && to === from) return;
  if (from === 'sold' || from === 'shipped') {
    if (to !== 'return_check' && to !== 'in_stock') {
      throw new Error('已售出/已发货苗木只能流转为退回待检或退回入库');
    }
    return;
  }
  if (!STOCK_POOL.includes(to)) {
    throw new Error('盘点/调整的目标状态只能是在库、退回待检或损耗');
  }
  if (to === from) throw new Error(`苗木已处于「${PLANT_STATUS_LABEL[to]}」状态，无需调整`);
}

/** 单个苗木库存操作：校验状态流转、更新 plants.status 并写入 inventory_logs */
export function adjustStock(db: Database, input: AdjustInput, user: { id: number; username: string }): AdjustResult {
  const op = input.op;
  if (!(op in ADJUST_OP_LABEL)) throw new Error('不支持的库存操作类型');
  const plant = (
    input.plant_id
      ? db.prepare('SELECT * FROM plants WHERE id = ?').get(input.plant_id)
      : db.prepare('SELECT * FROM plants WHERE code = ?').get(String(input.plant_code ?? '').trim())
  ) as { id: number; code: string; product_id: number; status: PlantStatus } | undefined;
  if (!plant) throw new Error(`苗木不存在：${input.plant_code ?? input.plant_id ?? ''}`);

  const from = plant.status;
  const to = input.to_status;
  assertTransition(from, to, op);
  const logType = resolveLogType(op, from, to);

  const run = db.transaction(() => {
    db.prepare("UPDATE plants SET status = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(to, plant.id);
    insertInventoryLog(db, {
      plant_id: plant.id,
      product_id: plant.product_id,
      type: logType,
      before_status: from,
      after_status: to,
      operator_id: user.id,
      operator_name: user.username,
      ref_type: input.ref_type ?? 'manual',
      ref_id: input.ref_id ?? null,
      note: input.note ?? '',
    });
    logOperation(
      user.id,
      user.username,
      '库存',
      ADJUST_OP_LABEL[op],
      plant.code,
      `${PLANT_STATUS_LABEL[from]} → ${PLANT_STATUS_LABEL[to]}${input.note ? '；' + input.note : ''}`
    );
  });
  run();
  return { plant_code: plant.code, before_status: from, after_status: to, log_type: logType };
}

/** 批量库存操作：逐个校验，失败的记录原因并跳过，成功的统一提交 */
export function batchAdjust(db: Database, input: BatchAdjustInput, user: { id: number; username: string }): BatchAdjustResult {
  const codes = (input.codes ?? []).map((c) => String(c).trim()).filter(Boolean);
  if (codes.length === 0) throw new Error('请填写苗木编号');
  if (codes.length > 500) throw new Error('单次最多处理 500 个苗木编号');
  const errors: { code: string; error: string }[] = [];
  let success = 0;
  const run = db.transaction(() => {
    for (const code of codes) {
      try {
        adjustStock(db, { plant_code: code, op: input.op, to_status: input.to_status, note: input.note }, user);
        success++;
      } catch (err: any) {
        errors.push({ code, error: err?.message ?? String(err) });
      }
    }
    logOperation(
      user.id,
      user.username,
      '库存',
      `批量${ADJUST_OP_LABEL[input.op]}`,
      `${codes.length} 个苗木`,
      `成功 ${success}，失败 ${errors.length}`
    );
  });
  run();
  return { total: codes.length, success, failed: errors.length, errors };
}

export interface LogQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  type?: string;
  date_from?: string;
  date_to?: string;
}

function buildLogWhere(q: LogQuery): { whereSql: string; params: any[] } {
  const where: string[] = [];
  const params: any[] = [];
  if (q.keyword) {
    where.push('(pl.code LIKE ? OR p.name LIKE ? OR l.note LIKE ?)');
    const kw = `%${q.keyword}%`;
    params.push(kw, kw, kw);
  }
  if (q.type) {
    where.push('l.type = ?');
    params.push(q.type);
  }
  if (q.date_from) {
    where.push('substr(l.created_at, 1, 10) >= ?');
    params.push(q.date_from);
  }
  if (q.date_to) {
    where.push('substr(l.created_at, 1, 10) <= ?');
    params.push(q.date_to);
  }
  return { whereSql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

const LOG_SELECT = `SELECT l.*, pl.code AS plant_code, p.name AS product_name
  FROM inventory_logs l
  JOIN plants pl ON pl.id = l.plant_id
  JOIN products p ON p.id = l.product_id`;

/** 库存流水列表 */
export function listLogs(db: Database, q: LogQuery): Paged<InventoryLog> {
  const { whereSql, params } = buildLogWhere(q);
  const total = (
    db
      .prepare(`SELECT COUNT(*) AS c FROM inventory_logs l JOIN plants pl ON pl.id = l.plant_id JOIN products p ON p.id = l.product_id ${whereSql}`)
      .get(...params) as { c: number }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const list = db
    .prepare(`${LOG_SELECT} ${whereSql} ORDER BY l.id DESC LIMIT ? OFFSET ?`)
    .all(...params, pageSize, ((q.page ?? 1) - 1) * pageSize) as InventoryLog[];
  return { list, total, page: q.page ?? 1, pageSize };
}

/** 库存流水导出行（中文表头） */
export function exportLogsRows(db: Database, q: LogQuery): Record<string, any>[] {
  const { whereSql, params } = buildLogWhere(q);
  const rows = db.prepare(`${LOG_SELECT} ${whereSql} ORDER BY l.id DESC`).all(...params) as (InventoryLog & {
    plant_code: string;
    product_name: string;
  })[];
  return rows.map((r) => ({
    时间: r.created_at,
    苗木编号: r.plant_code,
    商品名称: r.product_name,
    类型: LOG_TYPE_LABEL[r.type] ?? r.type,
    变更前状态: r.before_status ? (PLANT_STATUS_LABEL[r.before_status as PlantStatus] ?? r.before_status) : '',
    变更后状态: r.after_status ? (PLANT_STATUS_LABEL[r.after_status as PlantStatus] ?? r.after_status) : '',
    操作人: r.operator_name,
    单据类型: r.ref_type,
    备注: r.note,
  }));
}

export interface InventoryStats {
  counts: {
    in_stock: number;
    locked: number;
    to_ship: number;
    sold: number;
    shipped: number;
    return_check: number;
    waste: number;
    total: number;
  };
  threshold: number;
  alerts: { id: number; code: string; name: string; stock_count: number }[];
}

/** 库存统计：各状态数量 + 低库存预警 */
export function getInventoryStats(db: Database): InventoryStats {
  const counts = { in_stock: 0, locked: 0, to_ship: 0, sold: 0, shipped: 0, return_check: 0, waste: 0, total: 0 };
  const rows = db.prepare('SELECT status, COUNT(*) AS c FROM plants GROUP BY status').all() as { status: PlantStatus; c: number }[];
  for (const row of rows) {
    if (row.status in counts) counts[row.status] = row.c;
    counts.total += row.c;
  }
  const threshold = Number(getSetting('stock_alert_threshold', '5')) || 5;
  const alerts = db
    .prepare(
      `SELECT p.id, p.code, p.name,
        (SELECT COUNT(*) FROM plants pl WHERE pl.product_id = p.id AND pl.status = 'in_stock') AS stock_count
       FROM products p
       WHERE (SELECT COUNT(*) FROM plants pl WHERE pl.product_id = p.id AND pl.status = 'in_stock') < ?
       ORDER BY stock_count ASC, p.name ASC`
    )
    .all(threshold) as { id: number; code: string; name: string; stock_count: number }[];
  return { counts, threshold, alerts };
}
