import Link from 'next/link';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Avatar } from '@/components/ui/Avatar';
import { PostCard } from '@/components/cards';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return buildMetadata({
    title: '交流社区 - 枫友圈',
    description:
      '枫友圈植物爱好者交流社区：晒树、养护问答、品种鉴定、成长日记与买卖交流，与万千植物爱好者一起分享园艺乐趣。',
    path: '/forum',
  });
}

function Breadcrumbs() {
  return (
    <nav aria-label="面包屑" className="mb-8 text-xs text-ink-faint">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="hover:text-forest">首页</Link>
        </li>
        <li aria-hidden className="flex items-center gap-1.5">
          <span>/</span>
          <span className="text-ink-soft">交流社区</span>
        </li>
      </ol>
    </nav>
  );
}

export default async function ForumPage({ searchParams }: { searchParams: { sort?: string } }) {
  const sort = searchParams.sort === 'new' ? 'new' : 'hot';

  const [categories, posts, essencePosts, activeUsers] = await Promise.all([
    db.category.findMany({
      where: { type: 'forum', status: 'ACTIVE' },
      orderBy: { sortOrder: 'asc' },
    }),
    db.post.findMany({
      where: { status: 'VISIBLE' },
      orderBy:
        sort === 'new'
          ? [{ createdAt: 'desc' }]
          : [{ lastActivityAt: 'desc' }, { likesCount: 'desc' }],
      include: { user: true, category: true, images: { take: 1 } },
      take: 10,
    }),
    db.post.findMany({
      where: { status: 'VISIBLE', isEssence: true },
      orderBy: { lastActivityAt: 'desc' },
      include: { user: true, category: true, images: { take: 1 } },
      take: 3,
    }),
    db.user.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { followersCount: 'desc' },
      take: 5,
    }),
  ]);

  const boardCounts = await Promise.all(
    categories.map((c) =>
      db.post.count({ where: { categoryId: c.id, status: 'VISIBLE' } }),
    ),
  );

  return (
    <div className="container-site py-12">
      <Breadcrumbs />

      {/* 社区头 */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="section-kicker mb-3">
            <span className="label-en">Community</span>
          </div>
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">交流社区</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
            晒树、问答、品种鉴定、成长日记——与万千植物爱好者一起交流成长，分享每一棵枫树的故事。
          </p>
        </div>
        <Link href="/post/new" className="btn-maple">发布新帖</Link>
      </div>

      {/* 板块网格 */}
      <section className="mt-12">
        <SectionHeader kicker="Boards" title="社区板块" description="选择你感兴趣的板块，参与讨论。" />
        {categories.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c, i) => (
              <Link key={c.id} href={`/forum/${c.slug}`} className="card card-hover flex gap-4 p-5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-forest-mist">
                  {c.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.icon} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3E6B4A" strokeWidth="1.6" aria-hidden>
                      <path d="M12 21c0-6 3-10 8-12-1 7-4 10-8 12z" />
                      <path d="M12 21C12 15 9 11 4 9c1 7 4 10 8 12z" />
                      <path d="M12 21v-6" />
                    </svg>
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-forest">{c.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                    {c.description || '欢迎来此板块交流分享你的园艺心得。'}
                  </p>
                  <p className="mt-2 text-xs text-ink-faint">{boardCounts[i]} 帖</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="暂无板块" description="管理员可在后台「分类管理」中配置社区板块。" />
        )}
      </section>

      {/* 帖子流 + 侧栏 */}
      <div className="mt-16 grid gap-10 lg:grid-cols-[1fr_300px]">
        <section>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="section-kicker mb-3">
                <span className="label-en">Topics</span>
              </div>
              <h2 className="text-2xl font-bold leading-tight">{sort === 'new' ? '最新发布' : '热门讨论'}</h2>
            </div>
            <div className="flex gap-2">
              <Link href="/forum?sort=hot" className={cn('chip', sort === 'hot' && 'border-forest bg-forest text-cream hover:border-forest hover:text-cream')}>
                热门
              </Link>
              <Link href="/forum?sort=new" className={cn('chip', sort === 'new' && 'border-forest bg-forest text-cream hover:border-forest hover:text-cream')}>
                最新
              </Link>
            </div>
          </div>
          {posts.length > 0 ? (
            <div className="grid gap-5">
              {posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="还没有帖子"
              description="成为第一个发帖的人，分享你的枫树故事。"
              action={<Link href="/post/new" className="btn-maple">发布新帖</Link>}
            />
          )}
        </section>

        <aside className="space-y-8">
          {/* 发帖 CTA */}
          <div className="rounded-lg border border-forest/15 bg-forest-mist/40 p-6">
            <p className="label-en">Join Us</p>
            <h3 className="mt-2 text-lg font-semibold text-forest">分享你的枫树故事</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              晒出你的枫树、提出养护问题，或帮其他花友鉴定品种。
            </p>
            <Link href="/post/new" className="btn-maple mt-4 w-full">立即发帖</Link>
          </div>

          {/* 精华帖 */}
          <div className="card p-6">
            <div className="section-kicker mb-3">
              <span className="label-en">Featured</span>
            </div>
            <h3 className="text-lg font-semibold text-forest">精华帖</h3>
            {essencePosts.length > 0 ? (
              <ul className="mt-4 space-y-4">
                {essencePosts.map((p) => (
                  <li key={p.id}>
                    <Link href={`/post/${p.id}`} className="group block">
                      <p className="line-clamp-2 text-sm leading-relaxed text-ink group-hover:text-maple">{p.title}</p>
                      <p className="mt-1 text-xs text-ink-faint">
                        {p.user.nickname} · {p.likesCount} 赞 · {p.commentsCount} 评论
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-ink-faint">暂无精华帖。</p>
            )}
          </div>

          {/* 活跃用户榜 */}
          <div className="card p-6">
            <div className="section-kicker mb-3">
              <span className="label-en">Top Contributors</span>
            </div>
            <h3 className="text-lg font-semibold text-forest">活跃用户</h3>
            {activeUsers.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {activeUsers.map((u) => (
                  <li key={u.id}>
                    <Link href={`/u/${u.id}`} className="flex items-center gap-3 rounded-md px-1 py-1.5 hover:bg-forest-mist/50">
                      <Avatar nickname={u.nickname} avatarUrl={u.avatarUrl} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{u.nickname}</span>
                      <span className="shrink-0 text-xs text-ink-faint">{u.followersCount} 关注</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-ink-faint">暂无活跃用户。</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
