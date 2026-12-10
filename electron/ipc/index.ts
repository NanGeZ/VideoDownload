/** 注册全部 IPC 处理器 */
import { registerAuthIpc } from './auth';
import { registerFilesIpc } from './files';
import { registerSettingsIpc } from './settings';
import { registerOrdersIpc } from './orders';
import { registerLiveIpc } from './live';
import { registerMatchingIpc } from './matching';
import { registerProductsIpc } from './products';
import { registerInventoryIpc } from './inventory';
import { registerWarehouseIpc } from './warehouse';
import { registerLogisticsIpc } from './logistics';
import { registerAfterSalesIpc } from './aftersales';
import { registerStatsIpc } from './stats';

export function registerIpc(): void {
  registerAuthIpc();
  registerFilesIpc();
  registerSettingsIpc();
  registerOrdersIpc();
  registerLiveIpc();
  registerMatchingIpc();
  registerProductsIpc();
  registerInventoryIpc();
  registerWarehouseIpc();
  registerLogisticsIpc();
  registerAfterSalesIpc();
  registerStatsIpc();
}
