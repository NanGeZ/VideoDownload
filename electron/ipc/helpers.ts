/** IPC 注册辅助：统一鉴权、错误包装、结果格式 */
import { ipcMain } from 'electron';
import type { ApiResult } from '../../shared/types';
import { session } from '../session';

type Handler<T> = (payload: any) => T | Promise<T>;

/**
 * 注册一个受权限保护的 IPC 处理器。
 * channel 命名规范：erp:<模块>:<动作>
 * perm 为空表示无需登录（如 login）。
 */
export function handle<T>(channel: string, perm: string | null, handler: Handler<T>): void {
  ipcMain.removeHandler(channel);
  ipcMain.handle(channel, async (_event, payload): Promise<ApiResult<T>> => {
    try {
      if (perm !== null) {
        session.require();
        if (perm !== '' && !session.can(perm)) {
          return { ok: false, error: '当前账号无权执行此操作' };
        }
      }
      const data = await handler(payload ?? {});
      return { ok: true, data };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? String(err) };
    }
  });
}
