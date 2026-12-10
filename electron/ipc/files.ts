/** 文件能力：图片本地保存/读取、Excel 导入导出（仅主进程访问文件系统） */
import { ipcMain, dialog, BrowserWindow } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { handle } from './helpers';
import { getDb, getDataDir, logOperation, parseJson } from '../db';
import { session } from '../session';

function uploadsDir(): string {
  const dir = path.join(getDataDir(), 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** 解析图片 key（uploads/xxx.png）为绝对路径，防止路径穿越 */
function resolveUpload(key: string): string {
  const abs = path.resolve(getDataDir(), key);
  const root = path.resolve(getDataDir());
  if (!abs.startsWith(root + path.sep) && abs !== root) throw new Error('非法文件路径');
  return abs;
}

const EXT_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

export function registerFilesIpc(): void {
  // 保存图片（dataURL），返回存储 key
  handle('erp:file:saveImage', '', ({ dataUrl, name }: { dataUrl: string; name?: string }) => {
    const match = /^data:([^;]+);base64,(.+)$/.exec(String(dataUrl ?? ''));
    if (!match) throw new Error('图片数据格式不正确');
    const ext = EXT_BY_MIME[match[1].toLowerCase()] ?? '.png';
    const safeName = (name ?? 'img').replace(/[^\w\u4e00-\u9fa5.-]/g, '_').slice(0, 40);
    const fileName = `${Date.now()}_${randomBytes(4).toString('hex')}${ext}`;
    const dir = uploadsDir();
    fs.writeFileSync(path.join(dir, fileName), Buffer.from(match[2], 'base64'));
    return `uploads/${fileName}`;
  });

  // 读取图片，返回 dataURL（渲染进程不直接访问文件系统）
  handle('erp:file:readImage', '', ({ key }: { key: string }) => {
    const abs = resolveUpload(String(key ?? ''));
    if (!fs.existsSync(abs)) return '';
    const buf = fs.readFileSync(abs);
    const ext = path.extname(abs).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.gif' ? 'image/gif' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return `data:${mime};base64,${buf.toString('base64')}`;
  });

  handle('erp:file:deleteImage', '', ({ key }: { key: string }) => {
    const abs = resolveUpload(String(key ?? ''));
    if (fs.existsSync(abs)) fs.rmSync(abs, { force: true });
    return true;
  });

  // Excel 导出：弹出保存对话框并写入
  handle(
    'erp:file:exportExcel',
    '',
    async ({ fileName, rows, sheetName }: { fileName: string; rows: Record<string, any>[]; sheetName?: string }) => {
      const ExcelJS = await import('exceljs');
      const win = BrowserWindow.getFocusedWindow();
      const savePath = dialog.showSaveDialogSync(win ?? undefined!, {
        title: '导出 Excel',
        defaultPath: fileName,
        filters: [{ name: 'Excel 文件', extensions: ['xlsx'] }],
      });
      if (!savePath) return { canceled: true, path: '' };

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(sheetName ?? '数据');
      if (rows.length > 0) {
        const headers = Object.keys(rows[0]);
        sheet.columns = headers.map((h) => ({ header: h, key: h, width: Math.max(12, Math.min(36, h.length * 2 + 6)) }));
        sheet.getRow(1).font = { bold: true };
        for (const row of rows) sheet.addRow(row);
      }
      await workbook.xlsx.writeFile(savePath);
      const me = session.get();
      if (me) logOperation(me.id, me.username, '文件', '导出Excel', fileName, `${rows.length} 行`);
      return { canceled: false, path: savePath };
    }
  );

  // Excel 导入：弹出打开对话框并解析为行数组
  handle('erp:file:importExcel', '', async ({ useFirstRowAsHeader }: { useFirstRowAsHeader?: boolean }) => {
    const win = BrowserWindow.getFocusedWindow();
    const files = dialog.showOpenDialogSync(win ?? undefined!, {
      title: '导入 Excel',
      filters: [{ name: 'Excel 文件', extensions: ['xlsx', 'xls'] }],
      properties: ['openFile'],
    });
    if (!files || files.length === 0) return { canceled: true, rows: [] as Record<string, any>[] };
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(files[0]);
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new Error('Excel 中没有可读取的工作表');
    const rows: Record<string, any>[] = [];
    const headerRow: string[] = [];
    sheet.eachRow((row, rowNumber) => {
      const values = (row.values as any[]).slice(1);
      if (rowNumber === 1 && useFirstRowAsHeader !== false) {
        values.forEach((v, i) => headerRow.push(String(v ?? '').trim() || `列${i + 1}`));
        return;
      }
      const obj: Record<string, any> = {};
      values.forEach((v, i) => {
        const key = headerRow[i] ?? `列${i + 1}`;
        obj[key] = v instanceof Date ? v.toISOString().slice(0, 19).replace('T', ' ') : (v ?? '');
      });
      rows.push(obj);
    });
    return { canceled: false, rows, path: files[0] };
  });
}
