/** 仓库拣货 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import * as warehouse from '../services/warehouse';
import type { TaskListQuery, ShipInput } from '../services/warehouse';

export function registerWarehouseIpc(): void {
  // 待拣货列表（待发货订单明细）
  handle('erp:warehouse:pendingItems', 'warehouse.view', (q: { keyword?: string }) =>
    warehouse.listPendingItems(getDb(), q)
  );

  // 批量生成拣货任务（每个订单明细一条独立任务）
  handle('erp:warehouse:generateTasks', 'warehouse.pick', ({ orderItemIds }: { orderItemIds: number[] }) =>
    warehouse.generateTasks(getDb(), orderItemIds, session.require())
  );

  // 拣货任务列表（状态过滤 + 各状态计数）
  handle('erp:warehouse:tasks', 'warehouse.view', (q: TaskListQuery) => warehouse.listTasks(getDb(), q));

  // 拣货确认（苗木编号核验，不一致拦截并记录日志）
  handle('erp:warehouse:confirmPick', 'warehouse.pick', ({ taskId, scannedCode }: { taskId: number; scannedCode: string }) =>
    warehouse.confirmPick(getDb(), taskId, scannedCode, session.require())
  );

  // 包装登记
  handle(
    'erp:warehouse:pack',
    'warehouse.pick',
    ({ taskId, packageImages, note }: { taskId: number; packageImages: string[]; note?: string }) =>
      warehouse.packTask(getDb(), taskId, packageImages, note ?? '', session.require())
  );

  // 订单级发货（每个订单独立运单记录）
  handle('erp:warehouse:ship', 'warehouse.ship', (input: ShipInput) => warehouse.shipOrders(getDb(), input, session.require()));

  // 导出拣货任务 Excel 行数据
  handle('erp:warehouse:exportRows', 'warehouse.view', (q: TaskListQuery) => warehouse.tasksToExportRows(getDb(), q));
}
