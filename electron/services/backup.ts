/** 数据备份与恢复：数据库 + 图片附件一并备份，带时间标记 */
import fs from 'node:fs';
import path from 'node:path';
import { getDb, getDataDir, getSetting, nowStr, closeDatabase, openDatabase } from '../db';
import type { BackupInfo } from '../../shared/types';

function backupRoot(): string {
  const custom = getSetting('backup_dir', '');
  const dir = custom && custom.trim() ? custom.trim() : path.join(getDataDir(), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

/** 创建一次完整备份（数据库 + uploads 图片），返回备份信息 */
export function createBackup(kind: 'manual' | 'auto' = 'manual'): BackupInfo {
  const stamp = nowStr().replace(/[-: ]/g, '').slice(0, 14); // yyyyMMddHHmmss
  const dirName = `backup-${stamp}`;
  const dest = path.join(backupRoot(), dirName);
  fs.mkdirSync(dest, { recursive: true });

  // VACUUM INTO 保证备份数据库的一致性（含 WAL 中未合并数据）
  const dbCopy = path.join(dest, 'app.db');
  getDb().prepare('VACUUM INTO ?').run(dbCopy);

  const uploads = path.join(getDataDir(), 'uploads');
  if (fs.existsSync(uploads)) {
    copyDir(uploads, path.join(dest, 'uploads'));
  }

  const manifest = {
    createdAt: nowStr(),
    kind,
    appVersion: getSetting('app_version', '1.0.0'),
    includes: ['app.db', 'uploads'],
  };
  fs.writeFileSync(path.join(dest, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');

  const stat = fs.statSync(dest);
  return {
    file: dirName,
    path: dest,
    size: dirSize(dest),
    createdAt: manifest.createdAt,
    kind,
    ...(stat ? {} : {}),
  };
}

function dirSize(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(p);
    else total += fs.statSync(p).size;
  }
  return total;
}

/** 自动备份：开启时按间隔执行，并清理超出保留数量的旧备份 */
export function runAutoBackup(): BackupInfo | null {
  if (getSetting('auto_backup', '1') !== '1') return null;
  const keep = Number(getSetting('keep_backups', '20')) || 20;
  const info = createBackup('auto');
  const list = listBackups().filter((b) => b.kind === 'auto');
  for (const old of list.slice(keep)) {
    try {
      fs.rmSync(old.path, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
  return info;
}

export function listBackups(): BackupInfo[] {
  const root = backupRoot();
  const result: BackupInfo[] = [];
  for (const name of fs.readdirSync(root)) {
    const p = path.join(root, name);
    if (!fs.statSync(p).isDirectory() || !name.startsWith('backup-')) continue;
    let kind: 'manual' | 'auto' = 'manual';
    let createdAt = '';
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(p, 'manifest.json'), 'utf-8'));
      kind = manifest.kind ?? 'manual';
      createdAt = manifest.createdAt ?? '';
    } catch {
      /* 兼容无 manifest 的备份 */
    }
    result.push({ file: name, path: p, size: dirSize(p), createdAt, kind });
  }
  return result.sort((a, b) => (a.file < b.file ? 1 : -1));
}

/**
 * 从备份恢复：
 * 1. 恢复前自动备份当前数据（pre-restore-时间戳）
 * 2. 用备份内容覆盖数据库与图片目录
 */
export function restoreBackup(backupPath: string): void {
  const resolved = path.resolve(backupPath);
  const dbFile = path.join(resolved, 'app.db');
  if (!fs.existsSync(dbFile)) throw new Error('备份文件无效：缺少 app.db');

  // 防止误覆盖：先备份当前数据
  const stamp = nowStr().replace(/[-: ]/g, '').slice(0, 14);
  const safeDir = path.join(backupRoot(), `pre-restore-${stamp}`);
  fs.mkdirSync(safeDir, { recursive: true });
  getDb().prepare('VACUUM INTO ?').run(path.join(safeDir, 'app.db'));
  const uploads = path.join(getDataDir(), 'uploads');
  if (fs.existsSync(uploads)) copyDir(uploads, path.join(safeDir, 'uploads'));

  // 关闭数据库连接后替换文件
  closeDatabase();
  try {
    const dataDir = path.join(getDataDir(), 'data');
    const target = path.join(dataDir, 'app.db');
    for (const suffix of ['', '-wal', '-shm']) {
      const f = target + suffix;
      if (fs.existsSync(f)) fs.rmSync(f);
    }
    fs.copyFileSync(dbFile, target);
    const backupUploads = path.join(resolved, 'uploads');
    if (fs.existsSync(backupUploads)) {
      if (fs.existsSync(uploads)) fs.rmSync(uploads, { recursive: true, force: true });
      copyDir(backupUploads, uploads);
    }
    openDatabase(getDataDir());
  } catch (err) {
    // 恢复失败时尝试回滚
    try {
      openDatabase(getDataDir());
    } catch {
      /* ignore */
    }
    throw err;
  }
}
