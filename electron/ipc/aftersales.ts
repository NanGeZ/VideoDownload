/** 售后管理 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import * as aftersales from '../services/aftersales';
import type { AfterSaleListQuery, AfterSaleInput, RecordInput, CloseInput } from '../services/aftersales';

export function registerAfterSalesIpc(): void {
  // 售后列表
  handle('erp:aftersales:list', 'aftersales.view', (q: AfterSaleListQuery) => aftersales.listAfterSales(getDb(), q));

  // 新建/编辑售后单（必须关联原始订单）
  handle('erp:aftersales:save', 'aftersales.edit', (input: AfterSaleInput) =>
    aftersales.saveAfterSale(getDb(), input, session.require())
  );

  // 追加处理记录 / 补发记录
  handle('erp:aftersales:addRecord', 'aftersales.edit', (input: RecordInput) =>
    aftersales.addRecord(getDb(), input, session.require())
  );

  // 关闭售后单（可选恢复订单状态）
  handle('erp:aftersales:close', 'aftersales.edit', (input: CloseInput) => aftersales.closeAfterSale(getDb(), input, session.require()));

  // 关联订单候选（按订单号/买家搜索）
  handle('erp:aftersales:candidateOrders', 'aftersales.view', ({ keyword }: { keyword?: string }) =>
    aftersales.candidateOrders(getDb(), keyword)
  );
}
