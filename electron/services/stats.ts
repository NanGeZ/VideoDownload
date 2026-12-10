/**
 * 数据统计服务：工作台与统计报表的纯查询计算。
 * 约定：第一参数为 better-sqlite3 数据库实例，纯函数、不依赖 electron。
 */
import type { Database } from 'better-sqlite3';
import { ORDER_STATUS_LABEL, EXCEPTION_TYPE_LABEL } from '../../shared/types';
import type { DashboardData, StatsResult } from '../../shared/types';

interface CountRow {
  c: number;
}

function count(db: Database, sql: string, ...params: (string | number)[]): number {
  const row = db.prepare(sql).get(...params) as CountRow | undefined;
  return row ? Number(row.c) : 0;
}

/** 本地日期 yyyy-MM-dd */
function fmtDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return fmtDate(d);
}

function assertDate(value: string, label: string): string {
  const v = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(new Date(`${v}T00:00:00`).getTime())) {
    throw new Error(`${label}日期格式不正确，应为 yyyy-MM-dd`);
  }
  return v;
}

function dateRange(from: string, to: string): string[] {
  if (from > to) throw new Error('开始日期不能晚于结束日期');
  const days: string[] = [];
  let cur = from;
  while (cur <= to) {
    days.push(cur);
    cur = addDays(cur, 1);
    if (days.length > 366) throw new Error('统计区间不能超过 366 天');
  }
  return days;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

const STOCK_STATUSES = "('in_stock','locked','to_ship')";
const SHIPPED_STATUSES = "('pending_pickup','in_transit','delivered')";

/** 工作台数据（全部实时计算） */
export function getDashboard(db: Database): DashboardData {
  const today = fmtDate(new Date());

  const todayOrders = count(db, "SELECT COUNT(*) AS c FROM orders WHERE date(created_at) = date('now','localtime')");
  const liveOrders = count(db, "SELECT COUNT(*) AS c FROM orders WHERE source = 'live'");
  const windowOrders = count(db, "SELECT COUNT(*) AS c FROM orders WHERE source = 'shop_window'");
  const pendingCheck = count(db, "SELECT COUNT(*) AS c FROM orders WHERE status = 'pending_check'");
  const pendingShip = count(db, "SELECT COUNT(*) AS c FROM orders WHERE status = 'pending_ship'");
  const shipped = count(db, `SELECT COUNT(*) AS c FROM orders WHERE status IN ${SHIPPED_STATUSES}`);
  const logisticsExceptions = count(db, "SELECT COUNT(*) AS c FROM logistics_tickets WHERE status != 'closed'");
  const afterSales = count(db, "SELECT COUNT(*) AS c FROM after_sales WHERE status = 'processing'");
  const stockTotal = count(db, `SELECT COUNT(*) AS c FROM plants WHERE status IN ${STOCK_STATUSES}`);

  // 最近 7 天（含今天）趋势，无订单补 0
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) days.push(addDays(today, -i));
  const trendRows = db
    .prepare(
      `SELECT date(created_at) AS d,
              COUNT(*) AS total,
              SUM(CASE WHEN source = 'live' THEN 1 ELSE 0 END) AS live_c,
              SUM(CASE WHEN source = 'shop_window' THEN 1 ELSE 0 END) AS window_c
       FROM orders WHERE date(created_at) >= ? AND date(created_at) <= ?
       GROUP BY date(created_at)`
    )
    .all(days[0], today) as { d: string; total: number; live_c: number | null; window_c: number | null }[];
  const trendMap = new Map(trendRows.map((r) => [r.d, r]));
  const trend7d = days.map((d) => {
    const r = trendMap.get(d);
    return {
      date: d,
      total: r ? Number(r.total) : 0,
      live: r ? Number(r.live_c ?? 0) : 0,
      window: r ? Number(r.window_c ?? 0) : 0,
    };
  });

  const sourcePie = [
    { name: '直播一物一拍', value: liveOrders },
    { name: '店铺橱窗', value: windowOrders },
  ];

  // 订单状态分布（按字典顺序，value>0 才返回）
  const statusRows = db.prepare('SELECT status, COUNT(*) AS c FROM orders GROUP BY status').all() as {
    status: string;
    c: number;
  }[];
  const statusMap = new Map(statusRows.map((r) => [r.status, Number(r.c)]));
  const statusPie = (Object.keys(ORDER_STATUS_LABEL) as (keyof typeof ORDER_STATUS_LABEL)[])
    .map((k) => ({ name: ORDER_STATUS_LABEL[k], value: statusMap.get(k) ?? 0 }))
    .filter((item) => item.value > 0);

  // 物流异常类型分布（value>0 才返回）
  const exceptionRows = db.prepare('SELECT exception_type, COUNT(*) AS c FROM logistics_tickets GROUP BY exception_type').all() as {
    exception_type: string;
    c: number;
  }[];
  const exceptionMap = new Map(exceptionRows.map((r) => [r.exception_type, Number(r.c)]));
  const exceptionPie = (Object.keys(EXCEPTION_TYPE_LABEL) as (keyof typeof EXCEPTION_TYPE_LABEL)[])
    .map((k) => ({ name: EXCEPTION_TYPE_LABEL[k], value: exceptionMap.get(k) ?? 0 }))
    .filter((item) => item.value > 0);

  // 商品销售排行（按数量降序前 10）
  const topProducts = (
    db
      .prepare(
        `SELECT product_name AS name, SUM(quantity) AS qty, SUM(amount) AS amt
         FROM order_items GROUP BY product_name ORDER BY qty DESC, amt DESC LIMIT 10`
      )
      .all() as { name: string; qty: number | null; amt: number | null }[]
  ).map((r) => ({ name: r.name, count: Number(r.qty ?? 0), amount: Number(r.amt ?? 0) }));

  return {
    todayOrders,
    liveOrders,
    windowOrders,
    pendingCheck,
    pendingShip,
    shipped,
    logisticsExceptions,
    afterSales,
    stockTotal,
    trend7d,
    sourcePie,
    statusPie,
    exceptionPie,
    topProducts,
  };
}

/** 区间统计报表 */
export function getReport(db: Database, date_from: string, date_to: string): StatsResult {
  const from = assertDate(date_from, '开始');
  const to = assertDate(date_to, '结束');
  const days = dateRange(from, to);

  // 每日订单数据
  const orderRows = db
    .prepare(
      `SELECT date(created_at) AS d,
              COUNT(*) AS orders,
              SUM(CASE WHEN source = 'live' THEN 1 ELSE 0 END) AS live_c,
              SUM(CASE WHEN source = 'shop_window' THEN 1 ELSE 0 END) AS window_c,
              IFNULL(SUM(total_amount), 0) AS amount
       FROM orders WHERE date(created_at) >= ? AND date(created_at) <= ?
       GROUP BY date(created_at)`
    )
    .all(from, to) as { d: string; orders: number; live_c: number | null; window_c: number | null; amount: number | null }[];
  const orderMap = new Map(orderRows.map((r) => [r.d, r]));

  // 每日发货数据（当天创建的 shipments 数）
  const shipRows = db
    .prepare(
      `SELECT date(created_at) AS d, COUNT(*) AS c FROM shipments
       WHERE date(created_at) >= ? AND date(created_at) <= ? GROUP BY date(created_at)`
    )
    .all(from, to) as { d: string; c: number }[];
  const shipMap = new Map(shipRows.map((r) => [r.d, Number(r.c)]));

  const daily = days.map((d) => {
    const r = orderMap.get(d);
    return {
      date: d,
      orders: r ? Number(r.orders) : 0,
      liveOrders: r ? Number(r.live_c ?? 0) : 0,
      windowOrders: r ? Number(r.window_c ?? 0) : 0,
      shipped: shipMap.get(d) ?? 0,
      amount: r ? Number(r.amount ?? 0) : 0,
    };
  });

  const totalOrders = daily.reduce((s, d) => s + d.orders, 0);
  const liveOrders = daily.reduce((s, d) => s + d.liveOrders, 0);
  const windowOrders = daily.reduce((s, d) => s + d.windowOrders, 0);
  const shipped = daily.reduce((s, d) => s + d.shipped, 0);

  const exceptionCount = count(db, 'SELECT COUNT(*) AS c FROM logistics_tickets WHERE date(created_at) >= ? AND date(created_at) <= ?', from, to);
  const lostCount = count(
    db,
    "SELECT COUNT(*) AS c FROM logistics_tickets WHERE exception_type = 'lost' AND date(created_at) >= ? AND date(created_at) <= ?",
    from,
    to
  );
  const damagedCount = count(
    db,
    "SELECT COUNT(*) AS c FROM logistics_tickets WHERE exception_type = 'damaged' AND date(created_at) >= ? AND date(created_at) <= ?",
    from,
    to
  );

  const summary = {
    totalOrders,
    liveOrders,
    windowOrders,
    shipped,
    exceptionRate: shipped > 0 ? round4(exceptionCount / shipped) : 0,
    lostRate: shipped > 0 ? round4(lostCount / shipped) : 0,
    damagedRate: shipped > 0 ? round4(damagedCount / shipped) : 0,
    afterSales: count(db, 'SELECT COUNT(*) AS c FROM after_sales WHERE date(created_at) >= ? AND date(created_at) <= ?', from, to),
    stockTotal: count(db, `SELECT COUNT(*) AS c FROM plants WHERE status IN ${STOCK_STATUSES}`),
  };

  const topProducts = (
    db
      .prepare(
        `SELECT oi.product_name AS name, SUM(oi.quantity) AS qty, SUM(oi.amount) AS amt
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE date(o.created_at) >= ? AND date(o.created_at) <= ?
         GROUP BY oi.product_name ORDER BY qty DESC, amt DESC LIMIT 10`
      )
      .all(from, to) as { name: string; qty: number | null; amt: number | null }[]
  ).map((r) => ({ name: r.name, count: Number(r.qty ?? 0), amount: Number(r.amt ?? 0) }));

  return { daily, summary, topProducts };
}
