import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { formatDate, truncate, cn } from '@/lib/utils';
import { extractToc, renderMarkdown, type TocItem } from '@/lib/markdown';
import { buildMetadata, breadcrumbJsonLd, articleJsonLd } from '@/lib/seo';
import { JsonLd } from '@/components/JsonLd';
import { Avatar } from '@/components/ui/Avatar';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ArticleCard, ProductCard, SpeciesCard } from '@/components/cards';
import { FavoriteButton, LikeButton, ReportButton } from '@/components/interactive/buttons';
import { CommentForm } from '@/components/interactive/CommentForm';

export const dynamic = 'force-dynamic';

/**
 * 为 renderMarkdown 输出的 <h2>/<h3> 按出现顺序注入锚点 id，
 * id 与 extractToc 生成的目录项一一对应（含重名去重后缀）。
 */
function injectHeadingIds(html: string, toc: TocItem[]): string {
  let index = 0;
  return html.replace(/<h([23])([^>]*)>/g, (full, level: string, attrs: string) => {
    const item = toc[index++];
    if (!item) return full;
    return `<h${level}${attrs} id="${item.id}">`;
  });
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const article = await db.article.findUnique({ where: { slug: params.slug } });
  if (!article || article.status !== 'PUBLISHED') {
    return buildMetadata({ title: '文章不存在 - 枫友圈', path: `/guide/${params.slug}`, noIndex: true });
  }
  return buildMetadata({
    title: `${article.title} - 种植养护`,
    description: article.summary || truncate(article.content, 120),
    path: `/guide/${article.slug}`,
    seo: article,
    ogImage: article.coverUrl,
    type: 'article',
    publishedTime: article.publishedAt ? new Date(article.publishedAt).toISOString() : undefined,
    modifiedTime: new Date(article.updatedAt).toISOString(),
  });
}

export default async function GuideArticlePage({ params }: { params: { slug: string } }) {
  const article = await db.article.findUnique({
    where: { slug: params.slug },
    include: { category: true, author: true },
  });
  if (!article || article.status !== 'PUBLISHED') notFound();

  const path = `/guide/${article.slug}`;
  const user = await getCurrentUser();

  const [taggings, comments, relatedSpecies, relatedArticles, relatedProducts, likeRow, favRow, likesCount] =
    await Promise.all([
      db.tagging.findMany({
        where: { targetType: 'article', targetId: article.id },
        include: { tag: true },
      }),
      db.comment.findMany({
        where: { targetType: 'article', targetId: article.id, status: 'VISIBLE', parentId: null },
        orderBy: { createdAt: 'desc' },
        include: {
          user: true,
          replies: {
            where: { status: 'VISIBLE' },
            orderBy: { createdAt: 'asc' },
            include: { user: true },
          },
        },
      }),
      db.species.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: [{ isRecommended: 'desc' }, { sortOrder: 'asc' }],
        take: 3,
      }),
      db.article.findMany({
        where: {
          status: 'PUBLISHED',
          id: { not: article.id },
          ...(article.categoryId ? { categoryId: article.categoryId } : {}),
        },
        orderBy: { publishedAt: 'desc' },
        include: { category: true },
        take: 3,
      }),
      db.product.findMany({
        where: { status: 'ON_SALE', isRecommended: true },
        orderBy: { salesCount: 'desc' },
        include: {
          skus: { where: { status: 'ACTIVE' }, orderBy: { price: 'asc' } },
          species: true,
        },
        take: 3,
      }),
      user
        ? db.like.findUnique({
            where: {
              userId_targetType_targetId: { userId: user.id, targetType: 'article', targetId: article.id },
            },
          })
        : null,
      user
        ? db.favorite.findUnique({
            where: {
              userId_targetType_targetId: { userId: user.id, targetType: 'article', targetId: article.id },
            },
          })
        : null,
      db.like.count({ where: { targetType: 'article', targetId: article.id } }),
    ]);

  await db.article.update({ where: { id: article.id }, data: { views: { increment: 1 } } });

  const toc = extractToc(article.content);
  const html = injectHeadingIds(renderMarkdown(article.content), toc);
  const commentCount = comments.reduce((sum, c) => sum + 1 + c.replies.length, 0);

  return (
    <div className="container-site py-10">
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: '首页', path: '/' },
            { name: '种植养护', path: '/guide' },
            { name: article.title, path },
          ]),
          articleJsonLd({
            title: article.title,
            description: article.summary || truncate(article.content, 120),
            path,
            cover: article.coverUrl,
            publishedAt: article.publishedAt,
            updatedAt: article.updatedAt,
            authorName: article.author?.nickname || '枫友圈编辑部',
          }),
        ]}
      />

      <nav aria-label="面包屑" className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
        <Link href="/" className="hover:text-forest">首页</Link>
        <span aria-hidden>/</span>
        <Link href="/guide" className="hover:text-forest">种植养护</Link>
        <span aria-hidden>/</span>
        <span className="line-clamp-1 text-ink-soft">{article.title}</span>
      </nav>

      {article.coverUrl && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-warm-line bg-forest-mist">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={article.coverUrl} alt={article.title} className="aspect-[21/9] w-full object-cover" />
        </div>
      )}

      <header className="mt-8 max-w-3xl">
        {article.category && (
          <Link href={`/guide?category=${article.category.slug}`} className="badge-forest">
            {article.category.name}
          </Link>
        )}
        <h1 className="mt-3 text-3xl font-bold leading-tight text-forest sm:text-4xl">{article.title}</h1>
        {article.summary && (
          <p className="mt-4 text-base leading-[1.9] text-ink-soft">{article.summary}</p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-faint">
          <span className="flex items-center gap-2">
            <Avatar
              nickname={article.author?.nickname || '枫友圈编辑部'}
              avatarUrl={article.author?.avatarUrl}
              size="sm"
            />
            <span className="text-ink-soft">{article.author?.nickname || '枫友圈编辑部'}</span>
          </span>
          {article.publishedAt && (
            <span>
              发布于{' '}
              <time dateTime={new Date(article.publishedAt).toISOString()}>
                {formatDate(article.publishedAt)}
              </time>
            </span>
          )}
          <span>更新于 {formatDate(article.updatedAt)}</span>
          <span>约 {article.readingMinutes} 分钟阅读</span>
          <span>{article.views + 1} 次浏览</span>
        </div>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-start">
        <article>
          <div className="md-body" dangerouslySetInnerHTML={{ __html: html }} />

          {taggings.length > 0 && (
            <div className="mt-10 flex flex-wrap items-center gap-2">
              <span className="text-xs text-ink-faint">标签：</span>
              {taggings.map((t) => (
                <Link key={t.id} href={`/guide?q=${encodeURIComponent(t.tag.name)}`} className="chip">
                  {t.tag.name}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3 border-y border-warm-line py-5">
            <LikeButton
              targetType="article"
              targetId={article.id}
              initialLiked={!!likeRow}
              initialCount={likesCount}
              path={path}
            />
            <FavoriteButton targetType="article" targetId={article.id} initialFavorited={!!favRow} path={path} />
            <span className="ml-auto">
              <ReportButton targetType="article" targetId={article.id} path={path} />
            </span>
          </div>

          <section className="mt-10" id="comments">
            <h2 className="text-xl font-semibold text-forest">评论（{commentCount}）</h2>
            <div className="mt-5">
              <CommentForm targetType="article" targetId={article.id} path={path} placeholder="写下你的想法或养护心得…" />
            </div>

            <div className="mt-8 space-y-7">
              {comments.length === 0 && (
                <p className="text-sm text-ink-faint">还没有评论，欢迎第一个发言。</p>
              )}
              {comments.map((c) => (
                <div key={c.id} id={`comment-${c.id}`}>
                  <div className="flex gap-3">
                    <Avatar nickname={c.user.nickname} avatarUrl={c.user.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-forest">{c.user.nickname}</p>
                      <p className="mt-0.5 text-xs text-ink-faint">
                        <time dateTime={new Date(c.createdAt).toISOString()}>{formatDate(c.createdAt, true)}</time>
                      </p>
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-[1.9] text-ink">{c.content}</p>
                    </div>
                  </div>

                  {c.replies.length > 0 && (
                    <div className="mt-4 space-y-4 border-l-2 border-warm-line pl-5">
                      {c.replies.map((r) => (
                        <div key={r.id} id={`comment-${r.id}`} className="flex gap-3">
                          <Avatar nickname={r.user.nickname} avatarUrl={r.user.avatarUrl} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-forest">{r.user.nickname}</p>
                            <p className="mt-0.5 text-xs text-ink-faint">
                              <time dateTime={new Date(r.createdAt).toISOString()}>{formatDate(r.createdAt, true)}</time>
                            </p>
                            <p className="mt-1.5 whitespace-pre-line text-sm leading-[1.9] text-ink">{r.content}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </article>

        {toc.length > 0 && (
          <aside className="hidden lg:block">
            <nav className="sticky top-24 rounded-lg border border-warm-line bg-cream-paper p-5" aria-label="文章目录">
              <p className="label-en">On This Page</p>
              <ul className="mt-3 space-y-1.5">
                {toc.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className={cn(
                        'block border-l-2 border-transparent py-0.5 text-sm leading-relaxed text-ink-soft transition-colors hover:border-maple hover:text-maple',
                        item.level === 3 ? 'pl-5' : 'pl-3',
                      )}
                    >
                      {item.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        )}
      </div>

      {relatedSpecies.length > 0 && (
        <section className="mt-14">
          <SectionHeader
            kicker="Maple Encyclopedia"
            title="相关品种"
            description="结合文章内容，进一步了解这些枫树品种。"
            more="/wiki"
            moreLabel="枫树百科"
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedSpecies.map((s) => (
              <SpeciesCard key={s.id} species={s} />
            ))}
          </div>
        </section>
      )}

      {relatedArticles.length > 0 && (
        <section className="mt-14">
          <SectionHeader
            kicker="Keep Reading"
            title="相关文章"
            description={article.category ? `「${article.category.name}」分类下的更多养护知识。` : '继续阅读养护知识。'}
            more="/guide"
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedArticles.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}

      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <SectionHeader
            kicker="Shop"
            title="相关商品"
            description="亿园生态自营组培枫树苗与园艺产品。"
            more="/shop"
            moreLabel="进入商城"
          />
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-3">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
