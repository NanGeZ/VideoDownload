import type { MetadataRoute } from 'next';
import { db } from '@/lib/db';
import { absoluteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/** 动态 Sitemap：收录首页、栏目、品种、文章、帖子、商品、企业页（SEO 基础设施） */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [species, articles, posts, products, pages, categories] = await Promise.all([
    db.species.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true, updatedAt: true } }),
    db.article.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true, updatedAt: true, publishedAt: true } }),
    db.post.findMany({ where: { status: 'VISIBLE' }, select: { id: true, updatedAt: true }, take: 5000 }),
    db.product.findMany({ where: { status: 'ON_SALE' }, select: { slug: true, updatedAt: true } }),
    db.page.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { status: 'ACTIVE' }, select: { type: true, slug: true } }),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/wiki'), changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/guide'), changeFrequency: 'daily', priority: 0.9 },
    { url: absoluteUrl('/forum'), changeFrequency: 'hourly', priority: 0.8 },
    { url: absoluteUrl('/shop'), changeFrequency: 'daily', priority: 0.8 },
    { url: absoluteUrl('/identify'), changeFrequency: 'weekly', priority: 0.7 },
    { url: absoluteUrl('/live'), changeFrequency: 'weekly', priority: 0.6 },
    { url: absoluteUrl('/sitemap'), changeFrequency: 'monthly', priority: 0.5 },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c) => ['wiki', 'forum', 'guide', 'shop'].includes(c.type))
    .map((c) => ({
      url: absoluteUrl(
        c.type === 'wiki' ? `/wiki?category=${c.slug}`
          : c.type === 'forum' ? `/forum/${c.slug}`
          : c.type === 'guide' ? `/guide?category=${c.slug}`
          : `/shop?category=${c.slug}`,
      ),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }));

  return [
    ...staticRoutes,
    ...categoryRoutes,
    ...species.map((s) => ({ url: absoluteUrl(`/wiki/${s.slug}`), lastModified: s.updatedAt, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...articles.map((a) => ({ url: absoluteUrl(`/guide/${a.slug}`), lastModified: a.updatedAt, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...posts.map((p) => ({ url: absoluteUrl(`/post/${p.id}`), lastModified: p.updatedAt, changeFrequency: 'monthly' as const, priority: 0.5 })),
    ...products.map((p) => ({ url: absoluteUrl(`/product/${p.slug}`), lastModified: p.updatedAt, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...pages.map((p) => ({ url: absoluteUrl(`/${p.slug}`), lastModified: p.updatedAt, changeFrequency: 'monthly' as const, priority: 0.5 })),
  ];
}
