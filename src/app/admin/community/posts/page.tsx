import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { moderatePostAction } from '@/lib/actions/admin';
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
const BASE = '/admin/community/posts';

const POST_TYPES = [
  { value: 'DISCUSSION', label: '讨论' },
  { value: 'IDENTIFY', label: '鉴定' },
  { value: 'QA', label: '问答' },
  { value: 'SHOWCASE', label: '展示' },
  { value: 'DIARY', label: '日记' },
  { value: 'TRADE', label: '交易' },
];

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const q = Array.isArray(searchParams.q) ? searchParams.q[0] : (searchParams.q ?? '');
  const status = Array.isArray(searchParams.status) ? searchParams.status[0] : (searchParams.status ?? '');
  const type = Array.isArray(searchParams.type) ? searchParams.type[0] : (searchParams.type ?? '');
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);

  const where = {
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
    ...(q ? { title: { contains: q } } : {}),
  };

  const [total, posts] = await Promise.all([
    db.post.count({ where }),
    db.post.findMany({
      where,
      include: {
        user: { select: { nickname: true } },
        category: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
  ]);

  const tabHref = (s?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (type) params.set('type', type);
    if (s) params.set('status', s);
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (type) params.set('type', type);
    if (p > 1) params.set('page', String(p));
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
  const typeLabel = (t: string) => POST_TYPES.find((x) => x.value === t)?.label ?? t;

  return (
    <div>
      <AdminHeader title="帖子管理" description="社区帖子的审核与加精管理" />

      <Tabs
        active={tabHref(status || undefined)}
        tabs={[
          { label: '全部', href: tabHref() },
          { label: '可见', href: tabHref('VISIBLE') },
          { label: '待审核', href: tabHref('PENDING') },
          { label: '已隐藏', href: tabHref('HIDDEN') },
          { label: '已删除', href: tabHref('DELETED') },
        ]}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBar action={BASE} placeholder="搜索帖子标题…" defaultValue={q} />
        <form action={BASE} method="get" className="flex items-center gap-2">
          {q && <input type="hidden" name="q" value={q} />}
          {status && <input type="hidden" name="status" value={status} />}
          <select name="type" defaultValue={type} className="input max-w-[160px] py-2">
            <option value="">全部类型</option>
            {POST_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}（{t.value}）
              </option>
            ))}
          </select>
          <button type="submit" className="btn-ghost btn-sm">
            筛选
          </button>
        </form>
      </div>

      <DataTable head={['标题', '作者', '板块', '类型', '状态', '精华', '浏览', '评论', '发布时间', '操作']}>
        {posts.map((p) => (
          <tr key={p.id}>
            <Td className="max-w-[260px]">
              <Link href={`/post/${p.id}`} target="_blank" className="link-grow">
                {p.title}
              </Link>
            </Td>
            <Td className="whitespace-nowrap text-ink-soft">{p.user.nickname}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{p.category?.name ?? '—'}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{typeLabel(p.type)}</Td>
            <Td>
              <StatusBadge status={p.status} />
            </Td>
            <Td>{p.isEssence ? <span className="badge-gold">精华</span> : '—'}</Td>
            <Td className="text-ink-soft">{p.views}</Td>
            <Td className="text-ink-soft">{p.commentsCount}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{formatDate(p.createdAt, true)}</Td>
            <Td>
              <div className="flex flex-wrap items-center gap-1.5">
                {p.status === 'VISIBLE' ? (
                  <ActionButton action={moderatePostAction.bind(null, p.id, 'hide')} confirm="确定隐藏该帖子吗？">
                    隐藏
                  </ActionButton>
                ) : (
                  <ActionButton action={moderatePostAction.bind(null, p.id, 'show')} confirm="确定显示该帖子吗？">
                    显示
                  </ActionButton>
                )}
                {p.isFeatured ? (
                  <ActionButton action={moderatePostAction.bind(null, p.id, 'unfeature')}>取消加精</ActionButton>
                ) : (
                  <ActionButton action={moderatePostAction.bind(null, p.id, 'feature')}>加精</ActionButton>
                )}
                {p.isEssence ? (
                  <ActionButton action={moderatePostAction.bind(null, p.id, 'unessence')}>取消精华</ActionButton>
                ) : (
                  <ActionButton action={moderatePostAction.bind(null, p.id, 'essence')}>精华</ActionButton>
                )}
                <ActionButton
                  action={moderatePostAction.bind(null, p.id, 'delete')}
                  confirm="确定删除该帖子吗？"
                  className="text-maple"
                >
                  删除
                </ActionButton>
              </div>
            </Td>
          </tr>
        ))}
        {posts.length === 0 && (
          <tr>
            <td colSpan={10} className="px-4 py-6 text-center text-ink-faint">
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
