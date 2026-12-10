/** 数据统计 IPC */
import { handle } from './helpers';
import { getDb } from '../db';
import { getDashboard, getReport } from '../services/stats';

export function registerStatsIpc(): void {
  handle('erp:stats:dashboard', 'stats.view', () => getDashboard(getDb()));

  handle('erp:stats:report', 'stats.view', ({ date_from, date_to }: { date_from: string; date_to: string }) =>
    getReport(getDb(), date_from, date_to)
  );

  // 角色已有权限回显（员工权限页矩阵；auth.ts 仅提供保存通道）
  handle('erp:roles:permissions', 'users.manage', ({ roleId }: { roleId: number }) => {
    const rows = getDb()
      .prepare('SELECT permission_id FROM role_permissions WHERE role_id = ?')
      .all(roleId) as { permission_id: number }[];
    return rows.map((r) => Number(r.permission_id));
  });
}
