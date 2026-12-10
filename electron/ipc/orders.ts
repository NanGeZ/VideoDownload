/** 订单 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import * as orders from '../services/orders';
import type { OrderListQuery, OrderInput } from '../services/orders';
import type { OrderStatus, CheckStatus } from '../../shared/types';

export function registerOrdersIpc(): void {
  handle('erp:orders:list', 'orders.view', (q: OrderListQuery) => orders.listOrders(getDb(), q));

  handle('erp:orders:detail', 'orders.view', ({ id }: { id: number }) => orders.getOrderDetail(getDb(), id));

  handle('erp:orders:save', 'orders.edit', (input: OrderInput) => orders.saveOrder(getDb(), input, session.require()));

  handle('erp:orders:delete', 'orders.delete', ({ id }: { id: number }) => orders.deleteOrder(getDb(), id, session.require()));

  handle('erp:orders:setStatus', 'orders.edit', ({ id, status, remark }: { id: number; status: OrderStatus; remark?: string }) =>
    orders.setOrderStatus(getDb(), id, status, remark, session.require())
  );

  handle('erp:orders:batchCheck', 'orders.edit', ({ ids, check }: { ids: number[]; check: CheckStatus }) =>
    orders.setCheckStatus(getDb(), ids, check, session.require())
  );

  // Excel 导入（文件选择对话框在 erp:file:importExcel，页面先取行数据再调用本接口）
  handle('erp:orders:import', 'orders.import', ({ rows }: { rows: Record<string, any>[] }) =>
    orders.importOrders(getDb(), rows, session.require())
  );

  // 导出行为 Excel 行数据
  handle('erp:orders:exportRows', 'orders.import', (q: OrderListQuery) => orders.ordersToExportRows(getDb(), q));
}
