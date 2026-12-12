import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate, truncate } from '@/lib/utils';
import { moderateCommentAction } from '@/lib/actions/admin';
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
const BASE = '/admin/community/comments';

export default async function AdminCommentsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q = Array.isArray(searchParams.q) ? searchParams.q[0] : (searchParams.q ?? '');
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);

  const where = q ? { content: { contains: q } } : {};

  const [total, comments] = await Promise.all([
    db.comment.count({ where }),
    db.comment.findMany({
      where,
      include: { user: { select: { nickname: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
  ]);

  // 解析多态关联目标（帖子 / 文章 / 商品）
  const idsOf = (t: string) => comments.filter((c) => c.targetType === t).map((c) => c.targetId);
  const [postMap, articleMap, productMap] = await Promise.all([
    db.post
      .findMany({ where: { id: { in: idsOf('post') } }, select: { id: true, title: true } })
      .then((rows) => new Map(rows.map((r) => [r.id, r.title]))),
    db.article
      .findMany({ where: { id: { in: idsOf('article') } }, select: { id: true, title: true } })
      .then((rows) => new Map(rows.map((r) => [r.id, r.title]))),
    db.product
      .findMany({ where: { id: { in: idsOf('product') } }, select: { id: true, name: true } })
      .then((rows) => new Map(rows.map((r) => [r.id, r.name]))),
  ]);

  function renderTarget(targetType: string, targetId: number) {
    if (targetType === 'post') {
      const title = postMap.get(targetId) ?? `帖子 #${targetId}`;
      return (
        <Link href={`/post/${targetId}`} target="_blank" className="link-grow">
          {title}
        </Link>
      );
    }
    if (targetType === 'article') return <span>{articleMap.get(targetId) ?? `文章 #${targetId}`}</span>;
    if (targetType === 'product') return <span>{productMap.get(targetId) ?? `商品 #${targetId}`}</span>;
    return <span>{targetType} #{targetId}</span>;
  }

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
      <AdminHeader title="评论管理" description="帖子 / 文章 / 商品下的最新评论" />

      <div className="mb-4">
        <SearchBar action={BASE} placeholder="搜索评论内容…" defaultValue={q} />
      </div>

      <DataTable head={['评论内容', '评论目标', '用户', '时间', '状态', '操作']}>
        {comments.map((c) => (
          <tr key={c.id}>
            <Td className="max-w-[320px] text-ink">{truncate(c.content, 80)}</Td>
            <Td className="max-w-[220px] whitespace-nowrap text-ink-soft">
              {renderTarget(c.targetType, c.targetId)}
            </Td>
            <Td className="whitespace-nowrap text-ink-soft">{c.user.nickname}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{formatDate(c.createdAt, true)}</Td>
            <Td>
              <StatusBadge status={c.status} />
            </Td>
            <Td>
              <div className="flex flex-wrap items-center gap-1.5">
                {c.status === 'VISIBLE' ? (
                  <ActionButton action={moderateCommentAction.bind(null, c.id, 'hide')} confirm="确定隐藏该评论吗？">
                    隐藏
                  </ActionButton>
                ) : c.status === 'HIDDEN' ? (
                  <ActionButton action={moderateCommentAction.bind(null, c.id, 'show')} confirm="确定显示该评论吗？">
                    显示
                  </ActionButton>
                ) : null}
                {c.status !== 'DELETED' && (
                  <ActionButton
                    action={moderateCommentAction.bind(null, c.id, 'delete')}
                    confirm="确定删除该评论吗？"
                    className="text-maple"
                  >
                    删除
                  </ActionButton>
                )}
              </div>
            </Td>
          </tr>
        ))}
        {comments.length === 0 && (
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
