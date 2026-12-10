/** 库存管理 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import {
  adjustStock,
  batchAdjust,
  exportLogsRows,
  getInventoryStats,
  listLogs,
  type AdjustInput,
  type BatchAdjustInput,
  type LogQuery,
} from '../services/inventory';

export function registerInventoryIpc(): void {
  handle('erp:inventory:logs', 'inventory.view', (q: LogQuery) => listLogs(getDb(), q));

  handle('erp:inventory:adjust', 'inventory.edit', (input: AdjustInput) => {
    const me = session.require();
    return adjustStock(getDb(), input, me);
  });

  handle('erp:inventory:batchAdjust', 'inventory.edit', (input: BatchAdjustInput) => {
    const me = session.require();
    return batchAdjust(getDb(), input, me);
  });

  handle('erp:inventory:stats', 'inventory.view', () => getInventoryStats(getDb()));

  handle('erp:inventory:exportRows', 'inventory.view', (q: LogQuery) => exportLogsRows(getDb(), q));
}
