/** 渲染进程 IPC 封装 */
import type { ApiResult } from '@shared/types';

declare global {
  interface Window {
    erp: {
      invoke(channel: string, payload?: unknown): Promise<unknown>;
      platform: string;
      versions: { electron: string; chrome: string; node: string };
    };
  }
}

/** 调用主进程业务接口，失败抛出 Error */
export async function invoke<T>(channel: string, payload?: unknown): Promise<T> {
  const res = (await window.erp.invoke(channel, payload)) as ApiResult<T>;
  if (!res || typeof res !== 'object') throw new Error('接口返回异常');
  if (!res.ok) throw new Error(res.error || '操作失败');
  return res.data;
}

/** 读取图片 dataURL */
export function readImage(key: string): Promise<string> {
  return invoke<string>('erp:file:readImage', { key });
}
