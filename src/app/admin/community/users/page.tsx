import Link from 'next/link';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { formatDate } from '@/lib/utils';
import { banUserAction } from '@/lib/actions/admin';
import {
  ActionButton,
  AdminHeader,
  DataTable,
  PagerInfo,
  SearchBar,
  StatusBadge,
  Td,
} from '@/components/admin/ui';
import { RoleSelect } from './RoleSelect';

export const dynamic = 'force-dynamic';

const PER_PAGE = 20;
const BASE = '/admin/community/users';

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q = Array.isArray(searchParams.q) ? searchParams.q[0] : (searchParams.q ?? '');
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);

  const me = await getCurrentUser();
  const where = q
    ? { OR: [{ nickname: { contains: q } }, { phone: { contains: q } }, { email: { contains: q } }] }
    : {};

  const [total, users] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
  ]);

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (p > 1) params.set('page', String(p));
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div>
      <AdminHeader title="用户管理" description="社区注册用户的账号与角色管理" />

      <div className="mb-4">
        <SearchBar action={BASE} placeholder="搜索昵称 / 手机 / 邮箱…" defaultValue={q} />
      </div>

      <DataTable head={['ID', '昵称', '手机', '邮箱', '角色', '状态', '积分', '注册时间', '操作']}>
        {users.map((u) => (
          <tr key={u.id}>
            <Td className="text-ink-soft">{u.id}</Td>
            <Td className="whitespace-nowrap">{u.nickname}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{u.phone ?? '—'}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{u.email ?? '—'}</Td>
            <Td>
              {me && u.id === me.id ? (
                <span className="text-xs text-ink-faint">{u.role}（本人）</span>
              ) : (
                <RoleSelect userId={u.id} role={u.role} />
              )}
            </Td>
            <Td>
              <StatusBadge status={u.status} />
            </Td>
            <Td className="text-ink-soft">{u.points}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{formatDate(u.createdAt, true)}</Td>
            <Td>
              {u.status === 'BANNED' ? (
                <ActionButton action={banUserAction.bind(null, u.id, 'unban')} confirm={`确定解封用户「${u.nickname}」吗？`}>
                  解封
                </ActionButton>
              ) : (
                <ActionButton action={banUserAction.bind(null, u.id, 'ban')} confirm={`确定封禁用户「${u.nickname}」吗？封禁后其登录会话将被清除。`}>
                  封禁
                </ActionButton>
              )}
            </Td>
          </tr>
        ))}
        {users.length === 0 && (
          <tr>
            <td colSpan={9} className="px-4 py-6 text-center text-ink-faint">
              暂无数据
            </td>
          </tr>
        )}
      </DataTable>

      <PagerInfo page={page} total={total} perPage={PER_PAGE} />
      <div className="mt-3 flex items-center gap-2">
        {page > 1 ? (
          <Link href={pageHref(page - 1)} className="page-btn">
            上一页
          </Link>
        ) : (
          <span className="page-btn opacity-40">上一页</span>
        )}
        {page < totalPages ? (
          <Link href={pageHref(page + 1)} className="page-btn">
            下一页
          </Link>
        ) : (
          <span className="page-btn opacity-40">下一页</span>
        )}
      </div>
    </div>
  );
}
