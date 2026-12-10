/** 直播一物一拍 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import * as live from '../services/live';
import type { SessionInput, DealInput } from '../services/live';

export function registerLiveIpc(): void {
  handle('erp:live:sessions', 'live.view', (q: { page?: number; pageSize?: number; keyword?: string }) =>
    live.listSessions(getDb(), q)
  );
  handle('erp:live:saveSession', 'live.edit', (input: SessionInput) => live.saveSession(getDb(), input, session.require()));
  handle('erp:live:deleteSession', 'live.edit', ({ id }: { id: number }) => live.deleteSession(getDb(), id, session.require()));

  handle(
    'erp:live:deals',
    'live.view',
    (q: { page?: number; pageSize?: number; keyword?: string; session_id?: number; match_status?: string }) =>
      live.listDeals(getDb(), q)
  );
  handle('erp:live:saveDeal', 'live.edit', (input: DealInput) => live.saveDeal(getDb(), input, session.require()));
  handle('erp:live:deleteDeal', 'live.edit', ({ id }: { id: number }) => live.deleteDeal(getDb(), id, session.require()));
}
