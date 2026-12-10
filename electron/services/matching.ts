/** 直播成交 ↔ 抖店正式订单 匹配业务逻辑
 * 规则：
 * 1. 匹配必须人工确认，手机尾号仅作为辅助依据，不允许仅凭尾号自动确认；
 * 2. 一条成交记录只能匹配一个订单（order_matches.live_deal_id 唯一）；
 * 3. 同一棵苗不能分配给多个有效订单；
 * 4. 已发货订单不允许解除匹配。
 */
import type { Database } from 'better-sqlite3';
import { logOperation } from '../db';
import type { LiveDeal, Order, OrderMatch, Paged } from '../../shared/types';

export interface MatchSuggestion {
  deal: LiveDeal;
  order: Order;
  basis: string;
  level: 'strong' | 'medium' | 'weak';
}

/** 生成候选匹配建议（仅供人工参考，不自动确认） */
export function suggestMatches(db: Database, limit = 50): MatchSuggestion[] {
  const deals = db
    .prepare("SELECT * FROM live_deals WHERE match_status = 'unmatched' AND pay_status = 'paid' ORDER BY id DESC LIMIT ?")
    .all(limit * 3) as LiveDeal[];
  const orders = db
    .prepare("SELECT * FROM orders WHERE status IN ('pending_check','pending_ship') ORDER BY id DESC LIMIT 500")
    .all() as Order[];
  const suggestions: MatchSuggestion[] = [];
  for (const deal of deals) {
    for (const order of orders) {
      const nameMatch = !!deal.buyer_nickname && deal.buyer_nickname === order.buyer_nickname;
      const tailMatch = !!deal.buyer_phone_tail && deal.buyer_phone_tail === order.phone_tail;
      const amountMatch = Math.abs((order.total_amount ?? 0) - (deal.price ?? 0)) < 0.01;
      if (nameMatch && tailMatch) {
        suggestions.push({ deal, order, basis: '买家昵称一致 + 手机尾号一致 + 金额核对', level: 'strong' });
      } else if (nameMatch && amountMatch) {
        suggestions.push({ deal, order, basis: '买家昵称一致 + 成交金额一致', level: 'medium' });
      } else if (tailMatch && amountMatch) {
        suggestions.push({ deal, order, basis: '手机尾号一致 + 成交金额一致（尾号仅作辅助，需人工核实买家身份）', level: 'weak' });
      }
      if (suggestions.length >= limit) break;
    }
    if (suggestions.length >= limit) break;
  }
  return suggestions;
}

export interface MatchInput {
  deal_id: number;
  order_id: number;
  basis: string;
  confirm: boolean;
}

/** 人工关联直播成交与正式订单 */
export function matchDeal(db: Database, input: MatchInput, user: { id: number; username: string }): number {
  if (!input.basis?.trim()) throw new Error('请填写匹配依据（如：昵称+尾号+金额人工核实）');
  const run = db.transaction(() => {
    const deal = db.prepare('SELECT * FROM live_deals WHERE id = ?').get(input.deal_id) as any;
    if (!deal) throw new Error('直播成交记录不存在');
    if (deal.match_status !== 'unmatched') throw new Error(`成交记录 ${deal.deal_no} 已关联其他订单，不允许重复关联`);
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(input.order_id) as any;
    if (!order) throw new Error('订单不存在');
    if (['cancelled', 'refunded'].includes(order.status)) throw new Error('已取消/已退款订单不能建立匹配');

    // 苗木分配校验：同一棵苗不能分配给多个有效订单
    if (deal.plant_id) {
      const used = db
        .prepare(
          `SELECT o.order_no, oi.plant_code FROM order_items oi JOIN orders o ON o.id = oi.order_id
           WHERE oi.plant_id = ? AND o.status NOT IN ('cancelled','refunded') AND o.id != ?`
        )
        .get(deal.plant_id, input.order_id) as any;
      if (used) throw new Error(`苗木 ${deal.plant_code} 已分配给订单 ${used.order_no}，禁止一苗多单`);
    }

    // 将苗木挂到订单明细上（优先补挂到未分配的明细行）
    if (deal.plant_id) {
      const item = db
        .prepare('SELECT id, plant_id FROM order_items WHERE order_id = ? AND (plant_id IS NULL OR plant_id = ?) ORDER BY id LIMIT 1')
        .get(input.order_id, deal.plant_id) as any;
      if (!item) throw new Error('该订单明细均已分配其他苗木，无法挂接本苗');
      if (item.plant_id !== deal.plant_id) {
        db.prepare('UPDATE order_items SET plant_id = ?, plant_code = ? WHERE id = ?').run(deal.plant_id, deal.plant_code, item.id);
        db.prepare("UPDATE plants SET status = 'locked', updated_at = datetime('now','localtime') WHERE id = ?").run(deal.plant_id);
      }
    }

    const status = input.confirm ? 'confirmed' : 'pending';
    const info = db
      .prepare(
        `INSERT INTO order_matches (order_id, live_deal_id, basis, status, matched_by, confirmed_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(input.order_id, input.deal_id, input.basis.trim(), status, user.id, input.confirm ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null);
    db.prepare('UPDATE live_deals SET match_status = ?, matched_order_id = ? WHERE id = ?').run(
      input.confirm ? 'confirmed' : 'matched', input.order_id, input.deal_id
    );
    // 直播单进入订单池：同步来源标记为直播（订单本身已存在抖店单号）
    if (order.source !== 'live') {
      db.prepare("UPDATE orders SET source = 'live', updated_at = datetime('now','localtime') WHERE id = ?").run(input.order_id);
    }
    logOperation(user.id, user.username, '订单匹配', input.confirm ? '确认匹配' : '提交匹配', `${deal.deal_no} -> ${order.order_no}`, input.basis);
    return Number(info.lastInsertRowid);
  });
  return run();
}

export function confirmMatch(db: Database, matchId: number, user: { id: number; username: string }): void {
  const match = db.prepare('SELECT * FROM order_matches WHERE id = ?').get(matchId) as any;
  if (!match) throw new Error('匹配记录不存在');
  if (match.status === 'confirmed') return;
  db.transaction(() => {
    db.prepare("UPDATE order_matches SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(now(), matchId);
    db.prepare("UPDATE live_deals SET match_status = 'confirmed' WHERE id = ?").run(match.live_deal_id);
  })();
  logOperation(user.id, user.username, '订单匹配', '确认匹配', `匹配ID ${matchId}`, match.basis);
}

/** 解除匹配（已发货订单禁止解除） */
export function unmatch(db: Database, matchId: number, user: { id: number; username: string }): void {
  const match = db.prepare('SELECT * FROM order_matches WHERE id = ?').get(matchId) as any;
  if (!match) throw new Error('匹配记录不存在');
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(match.order_id) as any;
  if (!order) throw new Error('订单不存在');
  if (['pending_pickup', 'in_transit', 'delivered'].includes(order.status)) throw new Error('订单已发货，不能解除匹配');
  const deal = db.prepare('SELECT * FROM live_deals WHERE id = ?').get(match.live_deal_id) as any;
  db.transaction(() => {
    if (deal?.plant_id) {
      // 释放苗木占用
      db.prepare('UPDATE order_items SET plant_id = NULL, plant_code = \'\' WHERE order_id = ? AND plant_id = ?').run(order.id, deal.plant_id);
      db.prepare("UPDATE plants SET status = 'in_stock', updated_at = datetime('now','localtime') WHERE id = ?").run(deal.plant_id);
    }
    db.prepare('DELETE FROM order_matches WHERE id = ?').run(matchId);
    db.prepare("UPDATE live_deals SET match_status = 'unmatched', matched_order_id = NULL WHERE id = ?").run(match.live_deal_id);
  })();
  logOperation(user.id, user.username, '订单匹配', '解除匹配', `${deal?.deal_no ?? ''} <-> ${order.order_no}`, '');
}

/** 待核实列表：未匹配的成交 + 待确认的匹配 */
export function pendingReview(db: Database): { deals: LiveDeal[]; matches: (OrderMatch & { deal_no: string; order_no: string })[] } {
  const deals = db
    .prepare(
      `SELECT d.*, s.session_no FROM live_deals d JOIN live_sessions s ON s.id = d.session_id
       WHERE d.match_status = 'unmatched' ORDER BY d.id DESC LIMIT 200`
    )
    .all() as LiveDeal[];
  const matches = db
    .prepare(
      `SELECT m.*, d.deal_no, o.order_no FROM order_matches m
       JOIN live_deals d ON d.id = m.live_deal_id JOIN orders o ON o.id = m.order_id
       WHERE m.status = 'pending' ORDER BY m.id DESC LIMIT 200`
    )
    .all() as (OrderMatch & { deal_no: string; order_no: string })[];
  return { deals, matches };
}

export function listMatches(db: Database, q: { page?: number; pageSize?: number; status?: string; keyword?: string }): Paged<OrderMatch & { deal_no: string; order_no: string; plant_code: string; buyer_nickname: string; price: number }> {
  const where: string[] = [];
  const params: any[] = [];
  if (q.status) {
    where.push('m.status = ?');
    params.push(q.status);
  }
  if (q.keyword) {
    where.push('(d.deal_no LIKE ? OR o.order_no LIKE ? OR d.plant_code LIKE ? OR d.buyer_nickname LIKE ?)');
    const kw = `%${q.keyword}%`;
    params.push(kw, kw, kw, kw);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM order_matches m JOIN live_deals d ON d.id = m.live_deal_id JOIN orders o ON o.id = m.order_id ${whereSql}`).get(...params) as { c: number }
  ).c;
  const pageSize = q.pageSize ?? 20;
  const list = db
    .prepare(
      `SELECT m.*, d.deal_no, d.plant_code, d.buyer_nickname, d.price, o.order_no
       FROM order_matches m JOIN live_deals d ON d.id = m.live_deal_id JOIN orders o ON o.id = m.order_id
       ${whereSql} ORDER BY m.id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, ((q.page ?? 1) - 1) * pageSize) as any;
  return { list, total, page: q.page ?? 1, pageSize };
}

function now(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
