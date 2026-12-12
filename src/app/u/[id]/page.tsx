import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { cn, formatDate, formatRelative, truncate } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Avatar } from '@/components/ui/Avatar';
import { ArticleCard, PostCard, SpeciesCard } from '@/components/cards';
import { FollowButton } from '@/components/interactive/buttons';

export const dynamic = 'force-dynamic';

const PER_PAGE = 10;

const TABS = [
  { key: 'posts', label: '帖子' },
  { key: 'replies', label: '回复' },
  { key: 'favorites', label: '收藏' },
  { key: 'records', label: '种植档案' },
] as const;

const PLANT_LOG_LABEL: Record<string, string> = {
  WATER: '浇水',
  FERTILIZE: '施肥',
  PRUNE: '修剪',
  PHOTO: '拍照',
  REPOT: '换盆',
  PEST: '病虫害',
  NOTE: '记录',
};

export async function generateMetadata({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  const user = Number.isInteger(id) && id > 0 ? await db.user.findUnique({ where: { id } }) : null;
  if (!user) return buildMetadata({ title: '用户不存在 - 枫友圈', path: `/u/${params.id}` });
  return buildMetadata({
    title: `${user.nickname} 的主页 - 枫友圈`,
    description: user.bio || `${user.nickname} 在枫友圈的个人主页，分享枫树种植与养护的点点滴滴。`,
    path: `/u/${user.id}`,
  });
}

export default async function UserProfilePage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { tab?: string; page?: string };
}) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const profileUser = await db.user.findUnique({ where: { id } });
  if (!profileUser || profileUser.status === 'DEACTIVATED') notFound();

  const currentUser = await getCurrentUser();
  const isSelf = currentUser?.id === profileUser.id;

  const tab = TABS.some((t) => t.key === searchParams.tab) ? (searchParams.tab as string) : 'posts';
  const page = Math.max(1, Number(searchParams.page) || 1);

  let following = false;
  if (currentUser && !isSelf) {
    const f = await db.follow.findUnique({
      where: { followerId_followingId: { followerId: currentUser.id, followingId: profileUser.id } },
    });
    following = !!f;
  }

  let content: React.ReactNode = null;
  let total = 0;

  if (tab === 'posts') {
    const where = { userId: profileUser.id, status: 'VISIBLE' };
    total = await db.post.count({ where });
    const posts = await db.post.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { user: true, category: true, images: { take: 1 } },
      take: PER_PAGE,
      skip: (page - 1) * PER_PAGE,
    });
    content = posts.length > 0 ? (
      <div className="grid gap-5">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    ) : (
      <EmptyState title="还没有发过帖子" description={isSelf ? '去社区分享你的第一篇帖子吧。' : 'TA 还没有发布帖子。'} />
    );
  } else if (tab === 'replies') {
    const where = { userId: profileUser.id, targetType: 'post', status: 'VISIBLE' };
    total = await db.comment.count({ where });
    const replies = await db.comment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: PER_PAGE,
      skip: (page - 1) * PER_PAGE,
    });
    const postIds = Array.from(new Set(replies.map((r) => r.targetId)));
    const posts = await db.post.findMany({
      where: { id: { in: postIds }, status: 'VISIBLE' },
      select: { id: true, title: true },
    });
    const titleMap = new Map(posts.map((p) => [p.id, p.title]));
    const visible = replies.filter((r) => titleMap.has(r.targetId));
    content = visible.length > 0 ? (
      <ul className="divide-y divide-warm-line rounded-lg border border-warm-line bg-cream-paper">
        {visible.map((r) => (
          <li key={r.id} className="p-5">
            <p className="line-clamp-2 text-sm leading-relaxed text-ink">{truncate(r.content, 120)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-faint">
              <Link href={`/post/${r.targetId}#comment-${r.id}`} className="link-grow text-forest">
                回复了《{titleMap.get(r.targetId)}》
              </Link>
              <time dateTime={r.createdAt.toISOString()}>{formatRelative(r.createdAt)}</time>
            </div>
          </li>
        ))}
      </ul>
    ) : (
      <EmptyState title="还没有回复" description={isSelf ? '去帖子下发表你的看法吧。' : 'TA 还没有发表回复。'} />
    );
  } else if (tab === 'favorites') {
    const favorites = await db.favorite.findMany({
      where: { userId: profileUser.id, targetType: { in: ['species', 'article', 'post'] } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    const speciesIds = favorites.filter((f) => f.targetType === 'species').map((f) => f.targetId);
    const articleIds = favorites.filter((f) => f.targetType === 'article').map((f) => f.targetId);
    const postIds = favorites.filter((f) => f.targetType === 'post').map((f) => f.targetId);
    const [speciesList, articles, favPosts] = await Promise.all([
      db.species.findMany({ where: { id: { in: speciesIds }, status: 'PUBLISHED' } }),
      db.article.findMany({
        where: { id: { in: articleIds }, status: 'PUBLISHED' },
        include: { category: true },
      }),
      db.post.findMany({ where: { id: { in: postIds }, status: 'VISIBLE' }, select: { id: true, title: true } }),
    ]);
    const hasAny = speciesList.length > 0 || articles.length > 0 || favPosts.length > 0;
    content = hasAny ? (
      <div className="space-y-10">
        {speciesList.length > 0 && (
          <div>
            <p className="label-en">Species</p>
            <h3 className="mt-1 text-lg font-semibold text-forest">收藏的品种</h3>
            <div className="mt-4 grid grid-cols-2 gap-5 md:grid-cols-3">
              {speciesList.map((s) => (
                <SpeciesCard key={s.id} species={s} />
              ))}
            </div>
          </div>
        )}
        {articles.length > 0 && (
          <div>
            <p className="label-en">Articles</p>
            <h3 className="mt-1 text-lg font-semibold text-forest">收藏的文章</h3>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {articles.map((a) => (
                <ArticleCard key={a.id} article={a} />
              ))}
            </div>
          </div>
        )}
        {favPosts.length > 0 && (
          <div>
            <p className="label-en">Posts</p>
            <h3 className="mt-1 text-lg font-semibold text-forest">收藏的帖子</h3>
            <ul className="mt-4 space-y-2.5">
              {favPosts.map((p) => (
                <li key={p.id}>
                  <Link href={`/post/${p.id}`} className="link-grow text-sm">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    ) : (
      <EmptyState title="还没有收藏" description={isSelf ? '看到喜欢的品种、文章或帖子就收藏起来吧。' : 'TA 还没有公开的收藏。'} />
    );
    total = 0;
  } else {
    const records = await db.plantRecord.findMany({
      where: { userId: profileUser.id },
      orderBy: { updatedAt: 'desc' },
      include: {
        species: { select: { nameZh: true, slug: true } },
        logs: { orderBy: { loggedAt: 'desc' }, take: 2 },
      },
    });
    content = records.length > 0 ? (
      <div className="grid gap-5">
        {records.map((r) => (
          <div key={r.id} className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-forest">{r.name}</h3>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-faint">
                  {r.species && (
                    <Link href={`/wiki/${r.species.slug}`} className="link-grow text-forest">
                      {r.species.nameZh}
                    </Link>
                  )}
                  {r.variety && <span>品种：{r.variety}</span>}
                  {r.plantedAt && <span>种植于 {formatDate(r.plantedAt)}</span>}
                  {r.location && <span>{r.location}</span>}
                </p>
              </div>
              {r.logs[0] && (
                <p className="shrink-0 text-xs text-ink-faint">
                  最新记录 {formatRelative(r.logs[0].loggedAt)}
                </p>
              )}
            </div>
            {r.logs.length > 0 && (
              <ul className="mt-4 space-y-2.5 border-t border-warm-line pt-4">
                {r.logs.map((log) => (
                  <li key={log.id} className="flex gap-3 text-sm">
                    <span className="badge-forest shrink-0">{PLANT_LOG_LABEL[log.type] || '记录'}</span>
                    <p className="min-w-0 flex-1 leading-relaxed text-ink-soft">{truncate(log.content, 80)}</p>
                    <time className="shrink-0 text-xs text-ink-faint">{formatDate(log.loggedAt)}</time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    ) : (
      <EmptyState title="还没有种植档案" description={isSelf ? '记录第一棵植物的成长故事吧。' : 'TA 还没有公开的种植档案。'} />
    );
  }

  const totalPages = tab === 'favorites' || tab === 'records' ? 1 : Math.max(1, Math.ceil(total / PER_PAGE));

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
            <span className="text-ink-soft">{profileUser.nickname} 的主页</span>
          </li>
        </ol>
      </nav>

      {/* 用户头部卡 */}
      <div className="rounded-lg border border-warm-line bg-cream-paper p-8 shadow-card">
        <div className="flex flex-wrap items-start gap-6">
          <Avatar nickname={profileUser.nickname} avatarUrl={profileUser.avatarUrl} size="lg" className="!h-20 !w-20 !text-2xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold leading-tight">{profileUser.nickname}</h1>
              <span className="badge-gold">Lv.{profileUser.level}</span>
              <span className="badge-forest">{profileUser.points} 积分</span>
            </div>
            {profileUser.bio && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{profileUser.bio}</p>
            )}
            <p className="mt-2 text-xs text-ink-faint">
              {formatDate(profileUser.createdAt)} 加入枫友圈
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-soft">
              <span><strong className="text-forest">{profileUser.postsCount}</strong> 帖子</span>
              <span><strong className="text-forest">{profileUser.followersCount}</strong> 粉丝</span>
              <span><strong className="text-forest">{profileUser.followingCount}</strong> 关注</span>
            </div>
          </div>
          <div className="shrink-0">
            {isSelf ? (
              <Link href="/account" className="btn-ghost btn-sm">编辑资料</Link>
            ) : currentUser ? (
              <FollowButton userId={profileUser.id} initialFollowing={following} path={`/u/${profileUser.id}`} />
            ) : (
              <Link href={`/login?redirect=${encodeURIComponent(`/u/${profileUser.id}`)}`} className="btn-primary btn-sm">
                + 关注
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Tab 切换 */}
      <div className="mt-8 flex flex-wrap gap-2.5 border-b border-warm-line pb-4">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/u/${profileUser.id}?tab=${t.key}`}
            className={cn(
              'chip',
              tab === t.key && 'border-forest bg-forest text-cream hover:border-forest hover:text-cream',
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* Tab 内容 */}
      <div className="mt-8">
        <SectionHeader
          kicker={tab === 'posts' ? 'Posts' : tab === 'replies' ? 'Replies' : tab === 'favorites' ? 'Favorites' : 'Plant Records'}
          title={
            tab === 'posts' ? 'TA 的帖子' : tab === 'replies' ? 'TA 的回复' : tab === 'favorites' ? 'TA 的收藏' : 'TA 的种植档案'
          }
        />
        {content}
        <Pagination
          page={page}
          totalPages={totalPages}
          basePath={`/u/${profileUser.id}`}
          query={{ tab }}
        />
      </div>
    </div>
  );
}
