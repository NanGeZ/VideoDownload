/** 系统设置、备份恢复 IPC */
import { dialog, BrowserWindow, app } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { handle } from './helpers';
import { getDb, getSetting, setSetting, getDataDir, logOperation } from '../db';
import { session } from '../session';
import { createBackup, listBackups, restoreBackup } from '../services/backup';
import { seedDemoData } from '../services/demo';
import type { BackupInfo, AppInfo, Category } from '../../shared/types';

export function registerSettingsIpc(): void {
  handle('erp:settings:getAll', 'settings.manage', () => {
    const rows = getDb().prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
    const result: Record<string, string> = {};
    for (const r of rows) result[r.key] = r.value;
    return result;
  });

  handle('erp:settings:save', 'settings.manage', (input: Record<string, string>) => {
    const me = session.require();
    for (const [k, v] of Object.entries(input)) setSetting(k, String(v));
    logOperation(me.id, me.username, '系统', '修改设置', Object.keys(input).join(','));
    return true;
  });

  handle('erp:app:info', '', (): AppInfo => {
    return {
      appVersion: app.getVersion(),
      dataDir: getDataDir(),
      dbPath: path.join(getDataDir(), 'data', 'app.db'),
      uploadDir: path.join(getDataDir(), 'uploads'),
      backupDir: getSetting('backup_dir', '') || path.join(getDataDir(), 'backups'),
    };
  });

  // 分类管理
  handle('erp:categories:list', 'products.view', () => {
    return getDb().prepare('SELECT * FROM categories ORDER BY sort, id').all() as Category[];
  });

  handle('erp:categories:save', 'settings.manage', (input: { id?: number; name: string; sort?: number }) => {
    const me = session.require();
    const db = getDb();
    if (!input.name?.trim()) throw new Error('分类名称不能为空');
    if (input.id) {
      db.prepare('UPDATE categories SET name = ?, sort = ? WHERE id = ?').run(input.name.trim(), input.sort ?? 0, input.id);
    } else {
      db.prepare('INSERT INTO categories (name, sort) VALUES (?, ?)').run(input.name.trim(), input.sort ?? 0);
    }
    logOperation(me.id, me.username, '系统', '维护商品分类', input.name, '');
    return true;
  });

  handle('erp:categories:delete', 'settings.manage', ({ id }: { id: number }) => {
    const me = session.require();
    const db = getDb();
    const used = db.prepare('SELECT COUNT(*) AS c FROM products WHERE category_id = ?').get(id) as { c: number };
    if (used.c > 0) throw new Error('该分类下仍有商品，不能删除');
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    logOperation(me.id, me.username, '系统', '删除商品分类', `分类ID ${id}`, '');
    return true;
  });

  // 快递公司列表
  handle('erp:settings:couriers', '', () => {
    return JSON.parse(getSetting('couriers', '[]')) as string[];
  });

  // 备份与恢复
  handle('erp:backup:list', 'backup.manage', () => listBackups());

  handle('erp:backup:create', 'backup.manage', () => {
    const me = session.require();
    const info = createBackup('manual');
    logOperation(me.id, me.username, '系统', '创建备份', info.file, '');
    return info as BackupInfo;
  });

  handle('erp:backup:restore', 'backup.manage', ({ path: backupPath }: { path: string }) => {
    const me = session.require();
    restoreBackup(backupPath);
    logOperation(me.id, me.username, '系统', '恢复备份', backupPath, '');
    return true;
  });

  handle('erp:backup:delete', 'backup.manage', ({ path: backupPath }: { path: string }) => {
    const me = session.require();
    const resolved = path.resolve(backupPath);
    const root = path.resolve(getSetting('backup_dir', '') || path.join(getDataDir(), 'backups'));
    if (!resolved.startsWith(root + path.sep)) throw new Error('非法备份路径');
    if (!fs.existsSync(resolved)) throw new Error('备份不存在');
    fs.rmSync(resolved, { recursive: true, force: true });
    logOperation(me.id, me.username, '系统', '删除备份', resolved, '');
    return true;
  });

  handle('erp:backup:chooseDir', 'backup.manage', () => {
    const win = BrowserWindow.getFocusedWindow();
    const dir = dialog.showOpenDialogSync(win ?? undefined!, {
      title: '选择备份目录',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (!dir || dir.length === 0) return '';
    setSetting('backup_dir', dir[0]);
    return dir[0];
  });

  // 演示/测试数据（仅在无业务数据时允许载入）
  handle('erp:settings:seedDemo', 'settings.manage', () => seedDemoData(session.require()));
}
