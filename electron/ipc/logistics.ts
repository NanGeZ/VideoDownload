/** 物流管理 IPC（人工维护模式：未接入物流查询 API） */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import * as logistics from '../services/logistics';
import type { ShipmentListQuery, ShipmentInput, EventInput, TicketListQuery, TicketInput } from '../services/logistics';
import type { ShipStatus } from '../../shared/types';

export function registerLogisticsIpc(): void {
  // 运单列表
  handle('erp:logistics:shipments', 'logistics.view', (q: ShipmentListQuery) => logistics.listShipments(getDb(), q));

  // 手动录入/修改物流单（运单号唯一，重复抛错）
  handle('erp:logistics:saveShipment', 'logistics.edit', (input: ShipmentInput) =>
    logistics.saveShipment(getDb(), input, session.require())
  );

  // Excel 批量导入物流单号
  handle('erp:logistics:batchImport', 'logistics.edit', ({ rows }: { rows: Record<string, any>[] }) =>
    logistics.batchImportShipments(getDb(), rows, session.require())
  );

  // 物流轨迹（人工录入）
  handle('erp:logistics:events', 'logistics.view', ({ shipmentId }: { shipmentId: number }) =>
    logistics.listEvents(getDb(), shipmentId)
  );

  handle('erp:logistics:addEvent', 'logistics.edit', (input: EventInput) => logistics.addEvent(getDb(), input, session.require()));

  // 物流状态更新（同步订单状态）
  handle('erp:logistics:setStatus', 'logistics.edit', ({ id, status }: { id: number; status: ShipStatus }) =>
    logistics.setShipStatus(getDb(), id, status, session.require())
  );

  // 异常工单
  handle('erp:logistics:tickets', 'logistics.view', (q: TicketListQuery) => logistics.listTickets(getDb(), q));

  handle('erp:logistics:saveTicket', 'logistics.edit', (input: TicketInput) => logistics.saveTicket(getDb(), input, session.require()));

  handle('erp:logistics:closeTicket', 'logistics.edit', ({ id, result }: { id: number; result?: string }) =>
    logistics.closeTicket(getDb(), id, result ?? '', session.require())
  );
}
