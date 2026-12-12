import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { deleteArticleAction } from '@/lib/actions/admin';
import {
  ActionButton,
  AdminHeader,
  DataTable,
  PagerInfo,
  SearchBar,
  StatusBadge,
  Tabs,
  Td,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const PER_PAGE = 20;
const BASE = '/admin/content/articles';

export default async function AdminArticlesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q = Array.isArray(searchParams.q) ? searchParams.q[0] : (searchParams.q ?? '');
  const status = Array.isArray(searchParams.status) ? searchParams.status[0] : (searchParams.status ?? '');
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);

  const where = {
    ...(status ? { status } : {}),
    ...(q ? { title: { contains: q } } : {}),
  };

  const [total, articles] = await Promise.all([
    db.article.count({ where }),
    db.article.findMany({
      where,
      include: { category: { select: { name: true } }, author: { select: { nickname: true } } },
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
  ]);

  const tabHref = (s?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (s) params.set('status', s);
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (p > 1) params.set('page', String(p));
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div>
      <AdminHeader
        title="文章管理"
        description="种植养护文章的发布与审核"
        actions={
          <Link href="/admin/content/articles/new" className="btn-primary btn-sm">
            新建文章
          </Link>
        }
      />

      <Tabs
        active={tabHref(status || undefined)}
        tabs={[
          { label: '全部', href: tabHref() },
          { label: '草稿', href: tabHref('DRAFT') },
          { label: '待审核', href: tabHref('PENDING') },
          { label: '已发布', href: tabHref('PUBLISHED') },
        ]}
      />

      <div className="mb-4">
        <SearchBar action={BASE} placeholder="搜索文章标题…" defaultValue={q} />
      </div>

      <DataTable
        head={['标题', '分类', '作者', '来源', '状态', '精选', '浏览', '发布时间', '操作']}
      >
        {articles.map((a) => (
          <tr key={a.id}>
            <Td className="max-w-[260px]">
              <Link href={`/admin/content/articles/${a.id}`} className="link-grow">
                {a.title}
              </Link>
            </Td>
            <Td className="whitespace-nowrap text-ink-soft">{a.category?.name ?? '—'}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{a.author?.nickname ?? '—'}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{a.contentType}</Td>
            <Td>
              <StatusBadge status={a.status} />
            </Td>
            <Td>{a.isFeatured ? <span className="badge-gold">精选</span> : '—'}</Td>
            <Td className="text-ink-soft">{a.views}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{a.publishedAt ? formatDate(a.publishedAt) : '—'}</Td>
            <Td>
              <div className="flex items-center gap-2">
                <Link href={`/admin/content/articles/${a.id}`} className="btn-ghost btn-sm">
                  编辑
                </Link>
                <ActionButton
                  action={deleteArticleAction.bind(null, a.id)}
                  confirm={`确定删除文章《${a.title}》吗？`}
                >
                  删除
                </ActionButton>
              </div>
            </Td>
          </tr>
        ))}
        {articles.length === 0 && (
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
