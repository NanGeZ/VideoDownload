/** 认证、员工账号与操作日志 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb, logOperation, parseJson } from '../db';
import { verifyPassword, hashPassword } from '../db/schema';
import type { LoginUser, User, Role, OperationLog, ListQuery, Paged } from '../../shared/types';

function loadLoginUser(userId: number): LoginUser {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.*, r.code AS role_code, r.name AS role_name FROM users u
       JOIN roles r ON r.id = u.role_id WHERE u.id = ?`
    )
    .get(userId) as any;
  if (!row) throw new Error('用户不存在');
  const perms = db
    .prepare(
      `SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?`
    )
    .all(row.role_id) as { code: string }[];
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role_id: row.role_id,
    role_code: row.role_code,
    role_name: row.role_name,
    phone: row.phone,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    permissions: perms.map((p) => p.code),
  };
}

export function registerAuthIpc(): void {
  // 免登录
  handle('erp:auth:login', null, ({ username, password }: { username: string; password: string }) => {
    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username ?? '').trim()) as any;
    if (!row) throw new Error('账号或密码错误');
    if (row.status !== 'active') throw new Error('该账号已被停用');
    if (!verifyPassword(String(password ?? ''), row.password_hash)) throw new Error('账号或密码错误');
    const user = loadLoginUser(row.id);
    session.set(user);
    logOperation(user.id, user.username, '系统', '登录', user.username, '登录系统');
    return user;
  });

  handle('erp:auth:logout', '', () => {
    const user = session.get();
    if (user) logOperation(user.id, user.username, '系统', '退出', user.username, '退出系统');
    session.set(null);
    return true;
  });

  handle('erp:auth:me', '', () => {
    return session.require();
  });

  handle('erp:auth:changePassword', '', ({ oldPassword, newPassword }: { oldPassword: string; newPassword: string }) => {
    const user = session.require();
    const db = getDb();
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as any;
    if (!verifyPassword(String(oldPassword ?? ''), row.password_hash)) throw new Error('原密码错误');
    if (!newPassword || String(newPassword).length < 6) throw new Error('新密码长度不能少于 6 位');
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(
      hashPassword(String(newPassword)),
      user.id
    );
    logOperation(user.id, user.username, '系统', '修改密码', user.username, '');
    return true;
  });

  // 员工管理（users.manage）
  handle('erp:users:list', 'users.manage', (q: ListQuery) => {
    const db = getDb();
    const keyword = `%${q.keyword ?? ''}%`;
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id
           WHERE u.username LIKE ? OR u.display_name LIKE ?`
        )
        .get(keyword, keyword) as { c: number }
    ).c;
    const list = db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.role_id, u.phone, u.status, u.created_at, u.updated_at,
                r.code AS role_code, r.name AS role_name
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.username LIKE ? OR u.display_name LIKE ?
         ORDER BY u.id DESC LIMIT ? OFFSET ?`
      )
      .all(keyword, keyword, q.pageSize ?? 50, ((q.page ?? 1) - 1) * (q.pageSize ?? 50)) as User[];
    return { list, total, page: q.page ?? 1, pageSize: q.pageSize ?? 50 } as Paged<User>;
  });

  handle('erp:users:save', 'users.manage', (input: Partial<User> & { password?: string }) => {
    const me = session.require();
    const db = getDb();
    if (!input.username?.trim()) throw new Error('用户名不能为空');
    if (!input.role_id) throw new Error('请选择角色');
    if (input.id) {
      db.prepare(
        `UPDATE users SET username = ?, display_name = ?, role_id = ?, phone = ?, status = ?, updated_at = datetime('now','localtime') WHERE id = ?`
      ).run(input.username.trim(), input.display_name ?? '', input.role_id, input.phone ?? '', input.status ?? 'active', input.id);
      if (input.password) {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(input.password), input.id);
      }
      logOperation(me.id, me.username, '系统', '编辑员工', input.username, `员工ID ${input.id}`);
      return input.id;
    }
    if (!input.password || input.password.length < 6) throw new Error('初始密码长度不能少于 6 位');
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(input.username.trim());
    if (exists) throw new Error('用户名已存在');
    const info = db
      .prepare(
        `INSERT INTO users (username, password_hash, display_name, role_id, phone, status) VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(input.username.trim(), hashPassword(input.password), input.display_name ?? '', input.role_id, input.phone ?? '', input.status ?? 'active');
    logOperation(me.id, me.username, '系统', '新增员工', input.username, '');
    return Number(info.lastInsertRowid);
  });

  handle('erp:users:delete', 'users.manage', ({ id }: { id: number }) => {
    const me = session.require();
    if (id === me.id) throw new Error('不能删除当前登录账号');
    const db = getDb();
    const row = db.prepare('SELECT username FROM users WHERE id = ?').get(id) as any;
    if (!row) throw new Error('员工不存在');
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    logOperation(me.id, me.username, '系统', '删除员工', row.username, '');
    return true;
  });

  handle('erp:users:resetPassword', 'users.manage', ({ id, newPassword }: { id: number; newPassword: string }) => {
    const me = session.require();
    if (!newPassword || newPassword.length < 6) throw new Error('新密码长度不能少于 6 位');
    getDb().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), id);
    logOperation(me.id, me.username, '系统', '重置员工密码', `员工ID ${id}`, '');
    return true;
  });

  handle('erp:roles:list', 'users.manage', () => {
    return getDb().prepare('SELECT * FROM roles ORDER BY id').all() as Role[];
  });

  handle('erp:permissions:list', 'users.manage', () => {
    return getDb().prepare('SELECT * FROM permissions ORDER BY id').all();
  });

  handle(
    'erp:roles:savePermissions',
    'users.manage',
    ({ roleId, permissionIds }: { roleId: number; permissionIds: number[] }) => {
      const me = session.require();
      const db = getDb();
      db.transaction(() => {
        db.prepare('DELETE FROM role_permissions WHERE role_id = ?').run(roleId);
        const stmt = db.prepare('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)');
        for (const pid of permissionIds) stmt.run(roleId, pid);
      })();
      logOperation(me.id, me.username, '系统', '配置角色权限', `角色ID ${roleId}`, `${permissionIds.length} 项权限`);
      return true;
    }
  );

  // 操作日志（logs.view）
  handle('erp:logs:list', 'logs.view', (q: ListQuery) => {
    const db = getDb();
    const keyword = `%${q.keyword ?? ''}%`;
    const where = 'WHERE username LIKE ? OR module LIKE ? OR action LIKE ? OR target LIKE ? OR detail LIKE ?';
    const total = (
      db.prepare(`SELECT COUNT(*) AS c FROM operation_logs ${where}`).get(keyword, keyword, keyword, keyword, keyword) as {
        c: number;
      }
    ).c;
    const list = db
      .prepare(
        `SELECT * FROM operation_logs ${where} ORDER BY id DESC LIMIT ? OFFSET ?`
      )
      .all(keyword, keyword, keyword, keyword, keyword, q.pageSize ?? 20, ((q.page ?? 1) - 1) * (q.pageSize ?? 20)) as OperationLog[];
    return { list, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 } as Paged<OperationLog>;
  });
}
