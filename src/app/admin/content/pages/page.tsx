import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { deletePageAction } from '@/lib/actions/admin';
import {
  ActionButton,
  AdminHeader,
  DataTable,
  PagerInfo,
  SearchBar,
  StatusBadge,
  Td,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const PER_PAGE = 20;
const BASE = '/admin/content/pages';

export default async function AdminPagesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q = Array.isArray(searchParams.q) ? searchParams.q[0] : (searchParams.q ?? '');
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);

  const where = q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }] } : {};

  const [total, pages] = await Promise.all([
    db.page.count({ where }),
    db.page.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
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
      <AdminHeader
        title="页面管理"
        description="独立页面（关于我们 / 联系我们 / 帮助等）内容维护"
        actions={
          <Link href="/admin/content/pages/new" className="btn-primary btn-sm">
            新建页面
          </Link>
        }
      />

      <div className="mb-4">
        <SearchBar action={BASE} placeholder="搜索标题 / slug…" defaultValue={q} />
      </div>

      <DataTable head={['标题', 'slug', '模板', '状态', '更新时间', '操作']}>
        {pages.map((p) => (
          <tr key={p.id}>
            <Td className="max-w-[240px]">
              <Link href={`/admin/content/pages/${p.id}`} className="link-grow">
                {p.title}
              </Link>
            </Td>
            <Td className="whitespace-nowrap font-mono text-xs text-ink-soft">{p.slug}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{p.template}</Td>
            <Td>
              <StatusBadge status={p.status} />
            </Td>
            <Td className="whitespace-nowrap text-ink-soft">{formatDate(p.updatedAt, true)}</Td>
            <Td>
              <div className="flex items-center gap-2">
                <Link href={`/admin/content/pages/${p.id}`} className="btn-ghost btn-sm">
                  编辑
                </Link>
                <ActionButton action={deletePageAction.bind(null, p.id)} confirm={`确定删除页面「${p.title}」吗？`}>
                  删除
                </ActionButton>
              </div>
            </Td>
          </tr>
        ))}
        {pages.length === 0 && (
          <tr>
            <td colSpan={6} className="px-4 py-6 text-center text-ink-faint">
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
