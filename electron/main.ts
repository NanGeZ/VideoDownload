/** 苗木云 ERP 主进程入口 */
import { app, BrowserWindow, dialog } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { openDatabase, closeDatabase, getDataDir, getSetting } from './db';
import { registerIpc } from './ipc';
import { runAutoBackup } from './services/backup';

// 数据目录：Windows %APPDATA%/MapleERP（独立于安装目录，升级/卸载不丢失）
const userDataRoot = path.join(app.getPath('appData'), 'MapleERP');
app.setPath('userData', userDataRoot);

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 720,
    show: false,
    title: '苗木云 ERP',
    backgroundColor: '#f7f8fa',
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app
    .whenReady()
    .then(() => {
      try {
        fs.mkdirSync(path.join(userDataRoot, 'uploads'), { recursive: true });
        fs.mkdirSync(path.join(userDataRoot, 'backups'), { recursive: true });
        openDatabase(userDataRoot);
        registerIpc();
        createWindow();

        // 自动备份：启动后延迟 30 秒检查，之后按设置的间隔执行
        setTimeout(() => {
          try {
            runAutoBackup();
          } catch (err) {
            console.error('自动备份失败', err);
          }
        }, 30_000);
        const hours = Number(getSetting('auto_backup_interval_hours', '6')) || 6;
        setInterval(() => {
          try {
            runAutoBackup();
          } catch (err) {
            console.error('自动备份失败', err);
          }
        }, hours * 3600_000);
      } catch (err: any) {
        dialog.showErrorBox('启动失败', `数据库初始化失败：${err?.message ?? err}`);
        app.quit();
      }

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
      });
    })
    .catch((err) => {
      dialog.showErrorBox('启动失败', String(err));
      app.quit();
    });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    closeDatabase();
  });
}

export { getDataDir };
