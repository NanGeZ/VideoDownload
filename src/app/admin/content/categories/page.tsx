import Link from 'next/link';
import { db } from '@/lib/db';
import {
  AdminHeader,
  DataTable,
  SearchBar,
  StatusBadge,
  Tabs,
  Td,
} from '@/components/admin/ui';
import { CategoryDeleteButton } from './CategoryDeleteButton';

export const dynamic = 'force-dynamic';

const BASE = '/admin/content/categories';
const TAB_TYPES = ['wiki', 'forum', 'guide', 'shop'];

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q = Array.isArray(searchParams.q) ? searchParams.q[0] : (searchParams.q ?? '');
  const type = Array.isArray(searchParams.type) ? searchParams.type[0] : (searchParams.type ?? 'forum');

  const where = {
    type,
    ...(q ? { name: { contains: q } } : {}),
  };

  const categories = await db.category.findMany({
    where,
    include: { _count: { select: { children: true, posts: true, articles: true, products: true } } },
    orderBy: [{ sortOrder: 'desc' }, { id: 'asc' }],
  });

  const tabHref = (t: string) => {
    const params = new URLSearchParams();
    params.set('type', t);
    if (q) params.set('q', q);
    return `${BASE}?${params.toString()}`;
  };

  const contentCount = (c: (typeof categories)[number]) =>
    c.type === 'forum' ? c._count.posts : c.type === 'shop' ? c._count.products : c._count.articles;

  return (
    <div>
      <AdminHeader
        title="分类管理"
        description="各模块分类 / 板块的维护（删除前会校验子分类与关联内容）"
        actions={
          <Link href={`${BASE}/new?type=${type}`} className="btn-primary btn-sm">
            新建分类
          </Link>
        }
      />

      <Tabs
        active={tabHref(type)}
        tabs={TAB_TYPES.map((t) => ({ label: t, href: tabHref(t) }))}
      />

      <div className="mb-4">
        <SearchBar action={BASE} placeholder="搜索分类名称…" defaultValue={q} />
      </div>

      <DataTable head={['名称', 'slug', '描述', '排序', '状态', '内容数', '子分类', '操作']}>
        {categories.map((c) => (
          <tr key={c.id}>
            <Td className="max-w-[180px]">{c.name}</Td>
            <Td className="whitespace-nowrap font-mono text-xs text-ink-soft">{c.slug}</Td>
            <Td className="max-w-[260px] text-ink-soft">{c.description || '—'}</Td>
            <Td className="text-ink-soft">{c.sortOrder}</Td>
            <Td>
              <StatusBadge status={c.status} />
            </Td>
            <Td className="text-ink-soft">{contentCount(c)}</Td>
            <Td className="text-ink-soft">{c._count.children}</Td>
            <Td>
              <div className="flex items-center gap-2">
                <Link href={`${BASE}/${c.id}`} className="btn-ghost btn-sm">
                  编辑
                </Link>
                <CategoryDeleteButton categoryId={c.id} name={c.name} />
              </div>
            </Td>
          </tr>
        ))}
        {categories.length === 0 && (
          <tr>
            <td colSpan={8} className="px-4 py-6 text-center text-ink-faint">
              暂无数据
            </td>
          </tr>
        )}
      </DataTable>
    </div>
  );
}
