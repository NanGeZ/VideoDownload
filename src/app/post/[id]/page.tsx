import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata, breadcrumbJsonLd, discussionJsonLd } from '@/lib/seo';
import { formatDate, formatRelative, truncate } from '@/lib/utils';
import { JsonLd } from '@/components/JsonLd';
import { MarkdownBody } from '@/components/MarkdownBody';
import { Avatar } from '@/components/ui/Avatar';
import { PostTypeBadge } from '@/components/cards';
import { FavoriteButton, FollowButton, LikeButton, ReportButton } from '@/components/interactive/buttons';
import { CommentForm } from '@/components/interactive/CommentForm';
import { DeletePostButton, ShareButton } from './PostActions';
import { CommentActions } from './CommentActions';

export const dynamic = 'force-dynamic';

interface CommentNode {
  id: number;
  userId: number;
  content: string;
  likesCount: number;
  isAccepted: boolean;
  createdAt: Date;
  user: { id: number; nickname: string; avatarUrl: string | null };
}

function CommentRow({
  comment,
  postId,
  path,
  likedIds,
  currentUserId,
  isPostOwner,
  isAdmin,
  isQaPost,
  isReply = false,
}: {
  comment: CommentNode;
  postId: number;
  path: string;
  likedIds: Set<number>;
  currentUserId: number | null;
  isPostOwner: boolean;
  isAdmin: boolean;
  isQaPost: boolean;
  isReply?: boolean;
}) {
  return (
    <div id={`comment-${comment.id}`} className={isReply ? 'rounded-md border border-warm-line/70 bg-cream-paper/60 p-4' : ''}>
      <div className="flex items-center gap-3">
        <Link href={`/u/${comment.user.id}`}>
          <Avatar nickname={comment.user.nickname} avatarUrl={comment.user.avatarUrl} size="sm" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/u/${comment.user.id}`} className="text-sm font-medium text-forest hover:text-maple">
              {comment.user.nickname}
            </Link>
            {comment.isAccepted && <span className="badge-gold">最佳答案</span>}
          </div>
          <time className="text-xs text-ink-faint" dateTime={comment.createdAt.toISOString()}>
            {formatRelative(comment.createdAt)}
          </time>
        </div>
      </div>
      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-[1.9] text-ink">{comment.content}</p>
      <div className="mt-2.5 flex items-center gap-4">
        <LikeButton
          targetType="comment"
          targetId={comment.id}
          initialLiked={likedIds.has(comment.id)}
          initialCount={comment.likesCount}
          path={path}
          className="!border-0 !px-0 !py-0 text-xs"
        />
        <CommentActions
          postId={postId}
          commentId={comment.id}
          path={path}
          canDelete={currentUserId !== null && (currentUserId === comment.userId || isAdmin)}
          canAccept={isQaPost && isPostOwner && !comment.isAccepted}
        />
      </div>
    </div>
  );
}

export async function generateMetadata({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  const post = Number.isInteger(id) && id > 0 ? await db.post.findUnique({ where: { id } }) : null;
  if (!post) return buildMetadata({ title: '帖子不存在 - 枫友圈', path: `/post/${params.id}` });
  return buildMetadata({
    title: `${post.title} - 交流社区 - 枫友圈`,
    description: truncate(post.content, 120),
    path: `/post/${post.id}`,
    type: 'article',
    publishedTime: post.createdAt.toISOString(),
    modifiedTime: post.updatedAt.toISOString(),
  });
}

export default async function PostDetailPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const currentUser = await getCurrentUser();
  const post = await db.post.findUnique({
    where: { id },
    include: {
      user: true,
      category: true,
      images: { orderBy: { sortOrder: 'asc' } },
      species: true,
    },
  });
  if (!post) notFound();

  const isOwner = currentUser?.id === post.userId;
  const isAdmin = !!currentUser && currentUser.role !== 'USER';
  if (post.status !== 'VISIBLE' && !isOwner && !isAdmin) notFound();

  await db.post.update({ where: { id }, data: { views: { increment: 1 } } });

  const comments = await db.comment.findMany({
    where: { targetType: 'post', targetId: id, status: 'VISIBLE' },
    include: { user: { select: { id: true, nickname: true, avatarUrl: true } } },
    orderBy: [{ isAccepted: 'desc' }, { createdAt: 'asc' }],
  });

  // 当前用户的互动状态
  const likedIds = new Set<number>();
  let postLiked = false;
  let postFavorited = false;
  let authorFollowing = false;
  if (currentUser) {
    const [pl, pf, af, cls] = await Promise.all([
      db.like.findUnique({
        where: { userId_targetType_targetId: { userId: currentUser.id, targetType: 'post', targetId: id } },
      }),
      db.favorite.findUnique({
        where: { userId_targetType_targetId: { userId: currentUser.id, targetType: 'post', targetId: id } },
      }),
      db.follow.findUnique({
        where: { followerId_followingId: { followerId: currentUser.id, followingId: post.userId } },
      }),
      db.like.findMany({
        where: { userId: currentUser.id, targetType: 'comment', targetId: { in: comments.map((c) => c.id) } },
        select: { targetId: true },
      }),
    ]);
    postLiked = !!pl;
    postFavorited = !!pf;
    authorFollowing = !!af;
    for (const c of cls) likedIds.add(c.targetId);
  }

  // 评论两层结构：主楼 + 回复
  const commentMap = new Map(comments.map((c) => [c.id, c]));
  const rootOf = (c: (typeof comments)[number]): (typeof comments)[number] => {
    let cur = c;
    while (cur.parentId && commentMap.has(cur.parentId)) {
      cur = commentMap.get(cur.parentId)!;
    }
    return cur;
  };
  const roots: typeof comments = [];
  const repliesMap = new Map<number, typeof comments>();
  for (const c of comments) {
    const root = rootOf(c);
    if (root.id === c.id) {
      roots.push(c);
    } else {
      const list = repliesMap.get(root.id) ?? [];
      list.push(c);
      repliesMap.set(root.id, list);
    }
  }
  for (const list of repliesMap.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  const path = `/post/${id}`;
  const isQaPost = post.type === 'QA';

  return (
    <div className="container-site py-12">
      <JsonLd
        data={[
          discussionJsonLd({
            title: post.title,
            path,
            createdAt: post.createdAt,
            replyCount: comments.length,
            authorName: post.user.nickname,
          }),
          breadcrumbJsonLd([
            { name: '首页', path: '/' },
            { name: '交流社区', path: '/forum' },
            ...(post.category ? [{ name: post.category.name, path: `/forum/${post.category.slug}` }] : []),
            { name: post.title, path },
          ]),
        ]}
      />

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
          {post.category && (
            <li aria-hidden className="flex items-center gap-1.5">
              <span>/</span>
              <Link href={`/forum/${post.category.slug}`} className="hover:text-forest">{post.category.name}</Link>
            </li>
          )}
          <li aria-hidden className="flex items-center gap-1.5">
            <span>/</span>
            <span className="text-ink-soft">{truncate(post.title, 24)}</span>
          </li>
        </ol>
      </nav>

      <article className="mx-auto max-w-3xl">
        {/* 标题与徽章 */}
        <div className="flex flex-wrap items-center gap-2">
          <PostTypeBadge type={post.type} />
          {post.category && <span className="badge-neutral">{post.category.name}</span>}
          {post.isEssence && <span className="badge-gold">精华</span>}
          {post.status === 'PENDING' && <span className="badge-warn">草稿（仅自己可见）</span>}
        </div>
        <h1 className="mt-4 text-3xl font-bold leading-snug">{post.title}</h1>

        {/* 作者卡 */}
        <div className="mt-6 flex flex-wrap items-start gap-4 rounded-lg border border-warm-line bg-cream-paper p-5">
          <Link href={`/u/${post.user.id}`}>
            <Avatar nickname={post.user.nickname} avatarUrl={post.user.avatarUrl} size="lg" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link href={`/u/${post.user.id}`} className="text-base font-semibold text-forest hover:text-maple">
                {post.user.nickname}
              </Link>
              <span className="badge-gold">Lv.{post.user.level}</span>
              <time className="text-xs text-ink-faint" dateTime={post.createdAt.toISOString()}>
                发布于 {formatRelative(post.createdAt)}
              </time>
            </div>
            {post.user.bio && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">{post.user.bio}</p>}
            <p className="mt-1.5 text-xs text-ink-faint">{post.user.followersCount} 粉丝</p>
          </div>
          {currentUser && currentUser.id !== post.userId && (
            <FollowButton userId={post.user.id} initialFollowing={authorFollowing} path={path} />
          )}
        </div>

        {/* 正文 */}
        <div className="mt-8">
          <MarkdownBody content={post.content} />
        </div>

        {/* 图廊 */}
        {post.images.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {post.images.map((img) => (
              <div key={img.id} className="overflow-hidden rounded-lg border border-warm-line bg-forest-mist">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.alt || post.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {/* 视频链接 */}
        {post.videoUrl && (
          <a
            href={post.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 flex items-center gap-2 rounded-md border border-warm-line bg-cream-paper px-4 py-3 text-sm text-maple transition-colors hover:border-maple/50"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M10 8.5l6 3.5-6 3.5z" fill="currentColor" stroke="none" />
            </svg>
            观看关联视频：{post.videoUrl}
          </a>
        )}

        {/* 关联品种 */}
        {post.species && (
          <Link
            href={`/wiki/${post.species.slug}`}
            className="mt-6 flex items-center gap-4 rounded-lg border border-warm-line bg-forest-mist/40 p-4 transition-colors hover:border-forest/40"
          >
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md border border-warm-line bg-cream-paper">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={post.species.coverUrl || '/images/placeholder-plant.svg'}
                alt={post.species.nameZh}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="label-en">Species</p>
              <p className="mt-1 text-sm font-semibold text-forest">{post.species.nameZh}</p>
              {post.species.nameEn && (
                <p className="font-display text-xs italic text-ink-faint">{post.species.nameEn}</p>
              )}
            </div>
            <span className="ml-auto shrink-0 text-xs text-ink-soft">查看品种资料 →</span>
          </Link>
        )}

        {/* 互动条 */}
        <div className="mt-8 flex flex-wrap items-center gap-3 border-y border-warm-line py-5">
          <LikeButton targetType="post" targetId={post.id} initialLiked={postLiked} initialCount={post.likesCount} path={path} />
          <FavoriteButton targetType="post" targetId={post.id} initialFavorited={postFavorited} path={path} />
          <ShareButton title={post.title} path={path} />
          <div className="ml-auto flex items-center gap-4">
            <ReportButton targetType="post" targetId={post.id} path={path} />
            {isOwner && (
              <Link href={`/post/${post.id}/edit`} className="btn-ghost btn-sm">编辑</Link>
            )}
            {isOwner && <DeletePostButton postId={post.id} path={path} />}
          </div>
        </div>

        {/* 评论区 */}
        <section className="mt-10">
          <div className="section-kicker mb-3">
            <span className="label-en">Discussion</span>
          </div>
          <h2 className="text-2xl font-bold leading-tight">评论（{comments.length}）</h2>

          {roots.length > 0 ? (
            <div className="mt-8 space-y-6">
              {roots.map((c) => (
                <div key={c.id} className="border-b border-warm-line pb-6 last:border-b-0">
                  <CommentRow
                    comment={c}
                    postId={post.id}
                    path={path}
                    likedIds={likedIds}
                    currentUserId={currentUser?.id ?? null}
                    isPostOwner={isOwner}
                    isAdmin={isAdmin}
                    isQaPost={isQaPost}
                  />
                  {repliesMap.get(c.id) && repliesMap.get(c.id)!.length > 0 && (
                    <div className="mt-4 space-y-3 pl-6 sm:pl-10">
                      {repliesMap.get(c.id)!.map((r) => (
                        <CommentRow
                          key={r.id}
                          comment={r}
                          postId={post.id}
                          path={path}
                          likedIds={likedIds}
                          currentUserId={currentUser?.id ?? null}
                          isPostOwner={isOwner}
                          isAdmin={isAdmin}
                          isQaPost={isQaPost}
                          isReply
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-8 rounded-md border border-dashed border-warm-line bg-cream-paper/60 px-6 py-10 text-center text-sm text-ink-soft">
              还没有评论，来发表第一条看法吧。
            </p>
          )}

          {/* 底部评论框 */}
          <div className="mt-8">
            <CommentForm targetType="post" targetId={post.id} path={path} placeholder="写下你的评论，与楼主交流…" label="发表评论" />
          </div>
        </section>

        <p className="mt-10 text-xs text-ink-faint">
          浏览 {post.views} 次 · 发布于 {formatDate(post.createdAt, true)}
        </p>
      </article>
    </div>
  );
}
