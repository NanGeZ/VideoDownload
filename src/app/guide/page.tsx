import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { cn, formatDate } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { ArticleCard } from '@/components/cards';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 10;

type SearchParams = { [key: string]: string | string[] | undefined };

function firstString(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const categorySlug = firstString(searchParams.category)?.trim();
  const category = categorySlug
    ? await db.category.findFirst({ where: { type: 'guide', slug: categorySlug, status: 'ACTIVE' } })
    : null;

  return buildMetadata({
    title: category ? `${category.name} - 种植养护` : '种植养护 - 枫友圈',
    description:
      category?.description ||
      '日本枫树种植养护教程：浇水、土壤、光照、施肥、修剪、病虫害防治与四季管理，系统化的养护知识库。',
    path: '/guide',
  });
}

/** 置顶精选横向大卡 */
function FeaturedArticleCard({
  article,
}: {
  article: {
    slug: string;
    title: string;
    summary?: string | null;
    coverUrl?: string | null;
    publishedAt?: Date | string | null;
    readingMinutes?: number | null;
    category?: { name: string } | null;
  };
}) {
  return (
    <Link href={`/guide/${article.slug}`} className="card card-hover group flex flex-col overflow-hidden sm:flex-row">
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-forest-mist sm:aspect-auto sm:min-h-[230px] sm:w-1/2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={article.coverUrl || '/images/placeholder-plant.svg'}
          alt={article.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>
      <div className="flex flex-1 flex-col justify-center p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge-maple">精选</span>
          {article.category && <span className="badge-forest">{article.category.name}</span>}
        </div>
        <h3 className="mt-3 text-xl font-semibold leading-snug text-forest group-hover:text-maple">
          {article.title}
        </h3>
        {article.summary && (
          <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-ink-soft">{article.summary}</p>
        )}
        <p className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-faint">
          {article.publishedAt && (
            <time dateTime={new Date(article.publishedAt).toISOString()}>{formatDate(article.publishedAt)}</time>
          )}
          {article.readingMinutes ? <span>约 {article.readingMinutes} 分钟</span> : null}
        </p>
      </div>
    </Link>
  );
}

export default async function GuideListPage({ searchParams }: { searchParams: SearchParams }) {
  const q = firstString(searchParams.q)?.trim() ?? '';
  const categorySlug = firstString(searchParams.category)?.trim() ?? '';
  const page = Math.max(1, parseInt(firstString(searchParams.page) ?? '1', 10) || 1);

  const categories = await db.category.findMany({
    where: { type: 'guide', status: 'ACTIVE' },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  const activeCategory = categories.find((c) => c.slug === categorySlug) ?? null;

  // 搜索时不展示置顶精选区，精选文章回到常规列表参与排序
  const showFeatured = !q;
  const featured = showFeatured
    ? await db.article.findMany({
        where: {
          status: 'PUBLISHED',
          isFeatured: true,
          ...(activeCategory ? { categoryId: activeCategory.id } : {}),
        },
        orderBy: { publishedAt: 'desc' },
        include: { category: true },
        take: 2,
      })
    : [];

  const where = {
    status: 'PUBLISHED',
    ...(activeCategory ? { categoryId: activeCategory.id } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { summary: { contains: q } }] } : {}),
    ...(showFeatured && featured.length > 0 ? { id: { notIn: featured.map((a) => a.id) } } : {}),
  };

  const [total, articles] = await Promise.all([
    db.article.count({ where }),
    db.article.findMany({
      where,
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      include: { category: true },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="container-site py-12">
      <SectionHeader
        kicker="Care Guide"
        title="种植养护"
        description="从浇水、土壤、光照、施肥到修剪与病虫害防治，系统的日本枫树养护教程，帮你把树养好。"
      />

      {featured.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          {featured.map((a) => (
            <FeaturedArticleCard key={a.id} article={a} />
          ))}
        </div>
      )}

      <div className="mt-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <Link
            href="/guide"
            className={cn('chip', !activeCategory && 'border-forest/50 bg-forest-mist text-forest')}
          >
            全部文章
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/guide?category=${c.slug}`}
              className={cn('chip', activeCategory?.id === c.id && 'border-forest/50 bg-forest-mist text-forest')}
            >
              {c.name}
            </Link>
          ))}
        </div>

        <form method="get" action="/guide" className="flex w-full items-center gap-2 lg:w-80">
          {activeCategory ? <input type="hidden" name="category" value={activeCategory.slug} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="搜索养护文章…"
            className="input"
            aria-label="搜索养护文章"
          />
          <button type="submit" className="btn-primary btn-sm shrink-0">
            搜索
          </button>
        </form>
      </div>

      <p className="mt-6 text-xs text-ink-faint">
        {activeCategory ? `分类：${activeCategory.name} · ` : ''}
        {q ? `关键词：${q} · ` : ''}
        共 {total} 篇文章
      </p>

      {articles.length > 0 ? (
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
      ) : (
        <div className="mt-5">
          <EmptyState
            title="没有找到匹配的文章"
            description={q || activeCategory ? '换个关键词或分类试试，也可以浏览全部文章。' : '养护教程正在整理上架中。'}
            action={
              q || activeCategory ? (
                <Link href="/guide" className="btn-ghost btn-sm">
                  查看全部文章
                </Link>
              ) : undefined
            }
          />
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} basePath="/guide" query={{ q, category: categorySlug }} />
    </section>
  );
}
