/** Preload：向渲染进程暴露受控的 IPC 能力（contextIsolation 开启） */
import { contextBridge, ipcRenderer } from 'electron';

const ALLOWED_PREFIX = 'erp:';

contextBridge.exposeInMainWorld('erp', {
  invoke(channel: string, payload?: unknown): Promise<unknown> {
    if (typeof channel !== 'string' || !channel.startsWith(ALLOWED_PREFIX)) {
      return Promise.reject(new Error('非法的 IPC 通道'));
    }
    return ipcRenderer.invoke(channel, payload);
  },
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
});
