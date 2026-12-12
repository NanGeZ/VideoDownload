import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { formatDate } from '@/lib/utils';
import { AdminHeader, DataTable, Td } from '@/components/admin/ui';
import { updateAdminRoleAction } from '@/lib/actions/admin-shop';

export const dynamic = 'force-dynamic';

const ROLE_OPTIONS = [
  { value: 'SUPER_ADMIN', label: '超级管理员' },
  { value: 'CONTENT_ADMIN', label: '内容管理员' },
  { value: 'COMMUNITY_ADMIN', label: '社区管理员' },
  { value: 'SHOP_ADMIN', label: '商品管理员' },
  { value: 'USER', label: '普通用户（取消管理权限）' },
];

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: '超级管理员',
  CONTENT_ADMIN: '内容管理员',
  COMMUNITY_ADMIN: '社区管理员',
  SHOP_ADMIN: '商品管理员',
  USER: '普通用户',
};

export default async function AdminAdminsPage() {
  const current = await getCurrentUser();

  const admins = await db.user.findMany({
    where: { role: { not: 'USER' } },
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  });

  return (
    <div>
      <AdminHeader
        title="管理员与权限"
        description="超级管理员可分配内容 / 社区 / 商品模块权限；角色调整即时生效"
      />

      <DataTable head={['昵称', '邮箱', '手机', '角色', '注册时间', '最近登录', '调整角色']}>
        {admins.map((u) => {
          const isSelf = current?.id === u.id;
          return (
            <tr key={u.id}>
              <Td>
                <p className="font-medium text-forest">{u.nickname}</p>
                {isSelf && <span className="badge-gold">当前账号</span>}
              </Td>
              <Td className="text-xs text-ink-soft">{u.email || '—'}</Td>
              <Td className="text-xs text-ink-soft">{u.phone || '—'}</Td>
              <Td>
                <span className="badge-forest">{ROLE_LABELS[u.role] || u.role}</span>
              </Td>
              <Td className="whitespace-nowrap text-xs text-ink-soft">{formatDate(u.createdAt)}</Td>
              <Td className="whitespace-nowrap text-xs text-ink-soft">
                {u.lastLoginAt ? formatDate(u.lastLoginAt, true) : '—'}
              </Td>
              <Td>
                {isSelf ? (
                  <span className="text-xs text-ink-faint">不可修改自己的角色</span>
                ) : (
                  <form action={updateAdminRoleAction.bind(null, u.id)} className="flex items-center gap-1.5">
                    <select name="role" defaultValue={u.role} className="input max-w-[190px] px-2 py-1.5 text-xs">
                      {ROLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="btn-ghost btn-sm">
                      保存
                    </button>
                  </form>
                )}
              </Td>
            </tr>
          );
        })}
        {admins.length === 0 && (
          <tr>
            <td colSpan={7} className="px-4 py-6 text-center text-ink-faint">
              暂无管理员
            </td>
          </tr>
        )}
      </DataTable>

      <p className="mt-4 text-xs text-ink-faint">
        说明：仅超级管理员（SUPER_ADMIN）可调整角色，且不允许修改自己的角色；设置为「普通用户」将取消后台访问权限。
      </p>
    </div>
  );
}
