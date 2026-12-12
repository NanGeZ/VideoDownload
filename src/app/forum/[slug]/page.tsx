import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { PostCard } from '@/components/cards';
import { POST_TYPES } from '@/app/post/constants';

export const dynamic = 'force-dynamic';

const PER_PAGE = 20;

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const category = await db.category.findFirst({
    where: { slug: params.slug, type: 'forum' },
  });
  if (!category) return buildMetadata({ title: '板块不存在', path: `/forum/${params.slug}` });
  return buildMetadata({
    title: `${category.name} - 交流社区 - 枫友圈`,
    description: category.description || `${category.name}板块，枫友圈植物爱好者交流社区。`,
    path: `/forum/${category.slug}`,
    seo: category,
  });
}

export default async function ForumBoardPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { type?: string; q?: string; page?: string };
}) {
  const category = await db.category.findFirst({
    where: { slug: params.slug, type: 'forum' },
  });
  if (!category) notFound();

  const type = searchParams.type && POST_TYPES.some((t) => t.value === searchParams.type)
    ? searchParams.type
    : undefined;
  const q = (searchParams.q ?? '').trim();
  const page = Math.max(1, Number(searchParams.page) || 1);

  const where = {
    categoryId: category.id,
    status: 'VISIBLE',
    ...(type ? { type } : {}),
    ...(q ? { title: { contains: q } } : {}),
  };

  const [total, posts, boardCount] = await Promise.all([
    db.post.count({ where }),
    db.post.findMany({
      where,
      orderBy: { lastActivityAt: 'desc' },
      include: { user: true, category: true, images: { take: 1 } },
      take: PER_PAGE,
      skip: (page - 1) * PER_PAGE,
    }),
    db.post.count({ where: { categoryId: category.id, status: 'VISIBLE' } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="container-site py-12">
      {/* 面包屑 */}
      <nav aria-label="面包屑" className="mb-8 text-xs text-ink-faint">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-forest">首页</Link>
          </li>
          <li aria-hidden className="flex items-center gap-1.5">
            <span>/</span>
            <Link href="/forum" className="hover:text-forest">交流社区</Link>
          </li>
          <li aria-hidden className="flex items-center gap-1.5">
            <span>/</span>
            <span className="text-ink-soft">{category.name}</span>
          </li>
        </ol>
      </nav>

      {/* 板块头 */}
      <div className="rounded-lg border border-warm-line bg-cream-paper p-8 shadow-card">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="section-kicker mb-3">
              <span className="label-en">Board</span>
            </div>
            <h1 className="text-3xl font-bold leading-tight">{category.name}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
              {category.description || '欢迎来此板块交流分享你的园艺心得。'}
            </p>
            <p className="mt-3 text-xs text-ink-faint">共 {boardCount} 帖</p>
          </div>
          <Link href={`/post/new?categoryId=${category.id}`} className="btn-maple">在本板块发帖</Link>
        </div>
      </div>

      {/* 类型过滤 */}
      <div className="mt-8 flex flex-wrap gap-2.5">
        <Link
          href={`/forum/${category.slug}${q ? `?q=${encodeURIComponent(q)}` : ''}`}
          className={cn('chip', !type && 'border-forest bg-forest text-cream hover:border-forest hover:text-cream')}
        >
          全部
        </Link>
        {POST_TYPES.map((t) => {
          const query = new URLSearchParams();
          query.set('type', t.value);
          if (q) query.set('q', q);
          return (
            <Link
              key={t.value}
              href={`/forum/${category.slug}?${query.toString()}`}
              className={cn('chip', type === t.value && 'border-forest bg-forest text-cream hover:border-forest hover:text-cream')}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      {/* 搜索 */}
      <form action={`/forum/${category.slug}`} method="get" className="mt-6 flex max-w-md gap-2">
        {type && <input type="hidden" name="type" value={type} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="搜索本板块帖子标题…"
          className="input"
          aria-label="搜索帖子"
        />
        <button type="submit" className="btn-ghost shrink-0">搜索</button>
      </form>

      {/* 帖子列表 */}
      <div className="mt-10">
        <SectionHeader
          kicker={q ? 'Search Results' : 'Topics'}
          title={q ? `「${q}」的搜索结果（${total}）` : '帖子列表'}
          more="/post/new"
          moreLabel="发帖"
        />
        {posts.length > 0 ? (
          <div className="grid gap-5">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={q ? '没有找到相关帖子' : '本板块还没有帖子'}
            description={q ? '换个关键词试试，或直接发帖提问。' : '成为第一个在本板块发帖的人。'}
            action={<Link href="/post/new" className="btn-maple">发布新帖</Link>}
          />
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          basePath={`/forum/${category.slug}`}
          query={{ type, q }}
        />
      </div>
    </div>
  );
}
