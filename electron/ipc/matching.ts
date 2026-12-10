/** 订单匹配 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import * as matching from '../services/matching';

export function registerMatchingIpc(): void {
  handle('erp:match:suggestions', 'match.confirm', () => matching.suggestMatches(getDb()));
  handle('erp:match:list', 'orders.view', (q: { page?: number; pageSize?: number; status?: string; keyword?: string }) =>
    matching.listMatches(getDb(), q)
  );
  handle('erp:match:pendingReview', 'orders.view', () => matching.pendingReview(getDb()));
  handle(
    'erp:match:match',
    'match.confirm',
    (input: { deal_id: number; order_id: number; basis: string; confirm: boolean }) =>
      matching.matchDeal(getDb(), input, session.require())
  );
  handle('erp:match:confirm', 'match.confirm', ({ id }: { id: number }) => matching.confirmMatch(getDb(), id, session.require()));
  handle('erp:match:unmatch', 'match.confirm', ({ id }: { id: number }) => matching.unmatch(getDb(), id, session.require()));

  // 供匹配页面选择订单/成交的候选列表
  handle('erp:match:candidateOrders', 'orders.view', ({ keyword }: { keyword?: string }) =>
    getDb()
      .prepare(
        `SELECT o.* FROM orders o WHERE o.status IN ('pending_check','pending_ship')
         AND (o.order_no LIKE ? OR o.platform_order_no LIKE ? OR o.buyer_nickname LIKE ?)
         ORDER BY o.id DESC LIMIT 50`
      )
      .all(`%${keyword ?? ''}%`, `%${keyword ?? ''}%`, `%${keyword ?? ''}%`)
  );
}
