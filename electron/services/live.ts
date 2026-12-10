/** 直播场次与一物一拍业务逻辑 */
import type { Database } from 'better-sqlite3';
import { nextDealNo, nextSessionNo, nowStr, logOperation, parseJson } from '../db';
import type { LiveDeal, LiveSession, Paged, PayStatus } from '../../shared/types';

export interface SessionInput {
  id?: number;
  live_date: string;
  host: string;
  controller: string;
  note?: string;
  status?: 'open' | 'closed';
}

export function listSessions(db: Database, q: { page?: number; pageSize?: number; keyword?: string }): Paged<LiveSession> {
  const kw = `%${q.keyword ?? ''}%`;
  const total = (
    db
      .prepare('SELECT COUNT(*) AS c FROM live_sessions WHERE session_no LIKE ? OR host LIKE ? OR controller LIKE ?')
      .get(kw, kw, kw) as { c: number }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const list = db
    .prepare(
      `SELECT s.*,
        (SELECT COUNT(*) FROM live_deals d WHERE d.session_id = s.id) AS deal_count,
        (SELECT COALESCE(SUM(price),0) FROM live_deals d WHERE d.session_id = s.id) AS deal_amount
       FROM live_sessions s
       WHERE s.session_no LIKE ? OR s.host LIKE ? OR s.controller LIKE ?
       ORDER BY s.live_date DESC, s.id DESC LIMIT ? OFFSET ?`
    )
    .all(kw, kw, kw, pageSize, ((q.page ?? 1) - 1) * pageSize) as LiveSession[];
  return { list, total, page: q.page ?? 1, pageSize };
}

export function saveSession(db: Database, input: SessionInput, user: { id: number; username: string }): number {
  if (!input.live_date) throw new Error('请选择直播日期');
  if (!input.host?.trim()) throw new Error('请填写主播');
  let id = input.id ?? 0;
  if (input.id) {
    db.prepare(
      `UPDATE live_sessions SET live_date = ?, host = ?, controller = ?, note = ?, status = ?, updated_at = datetime('now','localtime') WHERE id = ?`
    ).run(input.live_date, input.host.trim(), input.controller ?? '', input.note ?? '', input.status ?? 'open', input.id);
  } else {
    const info = db
      .prepare(
        `INSERT INTO live_sessions (session_no, live_date, host, controller, note, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(nextSessionNo(), input.live_date, input.host.trim(), input.controller ?? '', input.note ?? '', input.status ?? 'open', user.id);
    id = Number(info.lastInsertRowid);
  }
  logOperation(user.id, user.username, '直播一物一拍', input.id ? '编辑直播场次' : '创建直播场次', `场次ID ${id}`, input.live_date);
  return id;
}

export function deleteSession(db: Database, id: number, user: { id: number; username: string }): void {
  const deals = db.prepare('SELECT COUNT(*) AS c FROM live_deals WHERE session_id = ?').get(id) as { c: number };
  if (deals.c > 0) throw new Error('该场次已有一物一拍记录，请先删除记录');
  const row = db.prepare('SELECT session_no FROM live_sessions WHERE id = ?').get(id) as any;
  if (!row) throw new Error('场次不存在');
  db.prepare('DELETE FROM live_sessions WHERE id = ?').run(id);
  logOperation(user.id, user.username, '直播一物一拍', '删除直播场次', row.session_no, '');
}

export interface DealInput {
  id?: number;
  session_id: number;
  plant_code: string;
  buyer_nickname: string;
  buyer_phone_tail: string;
  price: number;
  deal_time: string;
  pay_status: PayStatus;
  note?: string;
  images?: string[];
}

export function listDeals(
  db: Database,
  q: { page?: number; pageSize?: number; keyword?: string; session_id?: number; match_status?: string }
): Paged<LiveDeal> {
  const where: string[] = [];
  const params: any[] = [];
  if (q.session_id) {
    where.push('d.session_id = ?');
    params.push(q.session_id);
  }
  if (q.match_status) {
    where.push('d.match_status = ?');
    params.push(q.match_status);
  }
  if (q.keyword) {
    where.push('(d.deal_no LIKE ? OR d.plant_code LIKE ? OR d.buyer_nickname LIKE ? OR d.buyer_phone_tail LIKE ?)');
    const kw = `%${q.keyword}%`;
    params.push(kw, kw, kw, kw);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (db.prepare(`SELECT COUNT(*) AS c FROM live_deals d ${whereSql}`).get(...params) as { c: number }).c;
  const pageSize = q.pageSize ?? 20;
  const list = db
    .prepare(
      `SELECT d.*, s.session_no, o.order_no AS matched_order_no
       FROM live_deals d
       JOIN live_sessions s ON s.id = d.session_id
       LEFT JOIN orders o ON o.id = d.matched_order_id
       ${whereSql} ORDER BY d.id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, ((q.page ?? 1) - 1) * pageSize) as (LiveDeal & { images: string })[];
  for (const row of list) (row as any).images = parseJson<string[]>(row.images as unknown as string, []);
  return { list, total, page: q.page ?? 1, pageSize };
}

export function saveDeal(db: Database, input: DealInput, user: { id: number; username: string }): number {
  if (!input.session_id) throw new Error('请选择直播场次');
  if (!input.plant_code?.trim()) throw new Error('请填写苗木编号');
  if (!(input.price >= 0)) throw new Error('成交价格不正确');
  const session = db.prepare('SELECT id FROM live_sessions WHERE id = ?').get(input.session_id);
  if (!session) throw new Error('直播场次不存在');

  const plantCode = input.plant_code.trim();
  // 同一棵苗只允许成交一次（未匹配记录也占用，避免一苗两拍）
  const dupDeal = db
    .prepare("SELECT id, deal_no FROM live_deals WHERE plant_code = ? AND pay_status != 'refunded' AND id != ?")
    .get(plantCode, input.id ?? -1) as any;
  if (dupDeal) throw new Error(`苗木 ${plantCode} 已有一物一拍记录（${dupDeal.deal_no}），不允许重复成交`);

  const plant = db.prepare('SELECT id FROM plants WHERE code = ?').get(plantCode) as { id: number } | undefined;
  const images = JSON.stringify(input.images ?? []);

  let id = input.id ?? 0;
  if (input.id) {
    const deal = db.prepare('SELECT match_status FROM live_deals WHERE id = ?').get(input.id) as any;
    if (!deal) throw new Error('成交记录不存在');
    if (deal.match_status === 'confirmed') throw new Error('已确认匹配的成交记录不允许修改');
    db.prepare(
      `UPDATE live_deals SET session_id = ?, plant_code = ?, plant_id = ?, images = ?, buyer_nickname = ?, buyer_phone_tail = ?,
       price = ?, deal_time = ?, pay_status = ?, note = ? WHERE id = ?`
    ).run(input.session_id, plantCode, plant?.id ?? null, images, input.buyer_nickname ?? '', input.buyer_phone_tail ?? '',
      input.price, input.deal_time || nowStr(), input.pay_status, input.note ?? '', input.id);
  } else {
    const info = db
      .prepare(
        `INSERT INTO live_deals (deal_no, session_id, plant_code, plant_id, images, buyer_nickname, buyer_phone_tail, price, deal_time, pay_status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(nextDealNo(), input.session_id, plantCode, plant?.id ?? null, images, input.buyer_nickname ?? '',
        input.buyer_phone_tail ?? '', input.price, input.deal_time || nowStr(), input.pay_status, input.note ?? '');
    id = Number(info.lastInsertRowid);
  }
  logOperation(user.id, user.username, '直播一物一拍', input.id ? '编辑一物一拍' : '录入一物一拍', plantCode, `成交价 ${input.price}`);
  return id;
}

export function deleteDeal(db: Database, id: number, user: { id: number; username: string }): void {
  const deal = db.prepare('SELECT deal_no, match_status FROM live_deals WHERE id = ?').get(id) as any;
  if (!deal) throw new Error('成交记录不存在');
  if (deal.match_status === 'confirmed') throw new Error('已确认匹配的成交记录不允许删除，请先解除匹配');
  db.transaction(() => {
    db.prepare('DELETE FROM order_matches WHERE live_deal_id = ?').run(id);
    db.prepare('DELETE FROM live_deals WHERE id = ?').run(id);
  })();
  logOperation(user.id, user.username, '直播一物一拍', '删除一物一拍', deal.deal_no, '');
}
