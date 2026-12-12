import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { getSiteConfig } from '@/lib/settings';
import { buildMetadata, breadcrumbJsonLd, productJsonLd } from '@/lib/seo';
import { formatDate } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { JsonLd } from '@/components/JsonLd';
import { MarkdownBody } from '@/components/MarkdownBody';
import { ArticleCard, ProductCard, SpeciesCard } from '@/components/cards';
import { CommentForm } from '@/components/interactive/CommentForm';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';
import { ProductGallery } from '@/components/shop/ProductGallery';
import { SkuPicker } from '@/components/shop/SkuPicker';
import { ConsultButton, LiveClickButton } from '@/components/shop/ConsultButton';

export const dynamic = 'force-dynamic';

const COMMENT_PAGE_SIZE = 5;

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const product = await db.product.findUnique({
    where: { slug: params.slug },
    include: { category: true },
  });
  if (!product) return { title: '商品不存在' };
  return buildMetadata({
    title: product.name,
    description: product.subtitle || product.seoDescription || product.name,
    path: `/product/${product.slug}`,
    seo: product,
    ogImage: product.coverUrl,
  });
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { page?: string };
}) {
  const product = await db.product.findUnique({
    where: { slug: params.slug },
    include: {
      skus: { where: { status: 'ACTIVE' }, orderBy: [{ sortOrder: 'asc' }] },
      images: { orderBy: { sortOrder: 'asc' } },
      species: true,
      category: true,
    },
  });
  if (!product || product.status !== 'ON_SALE') notFound();

  const page = Math.max(1, Number(searchParams.page) || 1);
  const [user, config] = await Promise.all([getCurrentUser(), getSiteConfig()]);

  const [
    relatedArticles,
    relatedSpecies,
    relatedProducts,
    commentTotal,
    comments,
  ] = await Promise.all([
    db.article.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      take: 3,
    }),
    (async () => {
      const others = await db.species.findMany({
        where: { status: 'PUBLISHED', ...(product.speciesId ? { id: { not: product.speciesId } } : {}) },
        orderBy: [{ isRecommended: 'desc' }, { sortOrder: 'asc' }],
        take: 3,
      });
      return product.species ? [product.species, ...others].slice(0, 3) : others.slice(0, 3);
    })(),
    db.product.findMany({
      where: {
        status: 'ON_SALE',
        id: { not: product.id },
        ...(product.categoryId ? { categoryId: product.categoryId } : {}),
      },
      include: {
        skus: { where: { status: 'ACTIVE' }, orderBy: { price: 'asc' } },
        species: true,
      },
      orderBy: { salesCount: 'desc' },
      take: 4,
    }),
    db.comment.count({ where: { targetType: 'product', targetId: product.id, status: 'VISIBLE', parentId: null } }),
    db.comment.findMany({
      where: { targetType: 'product', targetId: product.id, status: 'VISIBLE', parentId: null },
      include: {
        user: true,
        replies: {
          where: { status: 'VISIBLE' },
          include: { user: true },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * COMMENT_PAGE_SIZE,
      take: COMMENT_PAGE_SIZE,
    }),
  ]);

  // 浏览量 +1（展示热度，供排序与后台分析）
  await db.product.update({ where: { id: product.id }, data: { views: { increment: 1 } } });

  const skus = product.skus.map((s) => ({
    id: s.id,
    name: s.name,
    spec: s.spec,
    price: s.price,
    originalPrice: s.originalPrice,
    stock: s.stock,
  }));
  const priceFrom = product.priceFrom ?? (skus.length > 0 ? Math.min(...skus.map((s) => s.price)) : null);
  const totalStock = skus.reduce((sum, s) => sum + s.stock, 0);
  const galleryImages = [
    ...(product.coverUrl ? [{ url: product.coverUrl, alt: product.name }] : []),
    ...product.images.map((img) => ({ url: img.url, alt: img.alt })),
  ];

  const path = `/product/${product.slug}`;

  return (
    <div className="container-site py-10">
      <JsonLd
        data={[
          productJsonLd({
            name: product.name,
            description: product.subtitle || product.seoDescription || product.name,
            path,
            cover: product.coverUrl,
            priceFrom,
            inStock: totalStock > 0,
          }),
          breadcrumbJsonLd([
            { name: '首页', path: '/' },
            { name: '植物商城', path: '/shop' },
            ...(product.category ? [{ name: product.category.name, path: `/shop?category=${product.category.slug}` }] : []),
            { name: product.name, path },
          ]),
        ]}
      />

      <Breadcrumbs
        items={[
          { name: '首页', href: '/' },
          { name: '植物商城', href: '/shop' },
          ...(product.category
            ? [{ name: product.category.name, href: `/shop?category=${product.category.slug}` }]
            : []),
          { name: product.name },
        ]}
      />

      {/* 商品主体 */}
      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <ProductGallery images={galleryImages} alt={product.name} />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {product.category && (
              <Link href={`/shop?category=${product.category.slug}`} className="badge-forest">
                {product.category.name}
              </Link>
            )}
            {product.species && (
              <Link href={`/wiki/${product.species.slug}`} className="badge-maple">
                {product.species.nameZh}
              </Link>
            )}
          </div>
          <h1 className="mt-3 text-2xl font-bold leading-tight sm:text-3xl">{product.name}</h1>
          {product.subtitle && <p className="mt-2 text-sm text-ink-soft">{product.subtitle}</p>}

          <div className="mt-6">
            <SkuPicker skus={skus} cartEnabled={!!user} path={path} skuLabel={product.skuLabel} />
          </div>

          {/* 规格参数表 */}
          <div className="mt-8 overflow-hidden rounded-lg border border-warm-line">
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-warm-line">
                  <th className="w-28 bg-forest-mist/50 px-4 py-2.5 text-left font-medium text-forest">
                    {product.skuLabel || '规格'}
                  </th>
                  <td className="px-4 py-2.5 text-ink-soft">
                    {skus.map((s) => `${s.name}${s.spec ? `（${s.spec}）` : ''}`).join(' / ') || '暂无规格'}
                  </td>
                </tr>
                <tr className="border-b border-warm-line">
                  <th className="bg-forest-mist/50 px-4 py-2.5 text-left font-medium text-forest">品种</th>
                  <td className="px-4 py-2.5 text-ink-soft">
                    {product.species
                      ? product.species.nameZh + (product.species.nameEn ? `（${product.species.nameEn}）` : '')
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <th className="bg-forest-mist/50 px-4 py-2.5 text-left font-medium text-forest">苗木状态</th>
                  <td className="px-4 py-2.5 text-ink-soft">
                    出圃前统一分级缓苗，带土保湿包装；不同规格对应不同苗龄与株高，详见规格说明。
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 发货 / 售后 / 种植建议 */}
          <div className="mt-6 space-y-4">
            {product.shippingNote && (
              <InfoBlock
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M3 8l9-4 9 4v8l-9 4-9-4V8z" />
                    <path d="M3 8l9 4 9-4M12 12v8" />
                  </svg>
                }
                title="发货说明"
                text={product.shippingNote}
              />
            )}
            {product.afterSaleNote && (
              <InfoBlock
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M12 3l7 3v5c0 4.5-2.9 8.4-7 10-4.1-1.6-7-5.5-7-10V6l7-3z" />
                    <path d="M9 12l2 2 4-4" />
                  </svg>
                }
                title="售后说明"
                text={product.afterSaleNote}
              />
            )}
            {product.plantingAdvice && (
              <InfoBlock
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M12 21v-8" />
                    <path d="M12 13c0-3.3-2.7-6-6-6 0 3.3 2.7 6 6 6z" />
                    <path d="M12 13c0-3.9 3.1-7 7-7 0 3.9-3.1 7-7 7z" />
                  </svg>
                }
                title="种植建议"
                text={product.plantingAdvice}
              />
            )}
          </div>

          {/* 联系客服 */}
          <div className="card mt-8 flex flex-wrap items-center gap-6 bg-forest-mist/30 p-6">
            {config.wechatQr && (
              <div className="shrink-0 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={config.wechatQr}
                  alt="客服微信二维码"
                  className="h-28 w-28 rounded-md border border-warm-line bg-cream-paper p-1"
                />
                <p className="mt-1.5 text-xs text-ink-faint">{config.wechatName || '扫码添加客服微信'}</p>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="label-en">Customer Service</p>
              <h2 className="mt-1.5 text-lg font-semibold text-forest">购买前想了解更多？</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                扫描二维码添加客服微信
                {config.phone ? `，或致电 ${config.phone}` : ''}
                ，咨询苗情、规格与发货安排。
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <ConsultButton targetId={product.id} path={path} />
                <LiveClickButton
                  href={config.douyinLiveUrl || '/live'}
                  path={path}
                  targetId={product.id}
                  trackConsult
                  label="抖音直播间选购"
                  className="btn-ghost"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 商品描述 */}
      {product.description && (
        <section className="mt-16">
          <SectionHeader kicker="Description" title="商品详情" />
          <div className="max-w-prose">
            <MarkdownBody content={product.description} />
          </div>
        </section>
      )}

      {/* 相关养护文章 */}
      {relatedArticles.length > 0 && (
        <section className="mt-16">
          <SectionHeader
            kicker="Care Guide"
            title="相关养护知识"
            description="移栽缓苗、浇水施肥与四季管理，看完再种更安心。"
            more="/guide"
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedArticles.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}

      {/* 相关品种 */}
      {relatedSpecies.length > 0 && (
        <section className="mt-16">
          <SectionHeader
            kicker="Maple Cultivars"
            title="相关品种图鉴"
            description="了解品种叶色变化与生长习性，选苗不踩坑。"
            more="/wiki"
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedSpecies.map((s) => (
              <SpeciesCard key={s.id} species={s} />
            ))}
          </div>
        </section>
      )}

      {/* 相关商品 */}
      {relatedProducts.length > 0 && (
        <section className="mt-16">
          <SectionHeader
            kicker="You May Also Like"
            title="同类商品推荐"
            description="同分类在售商品，规格与株型可对比选购。"
            more="/shop"
          />
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 评价区 */}
      <section className="mt-16">
        <SectionHeader
          kicker="Reviews"
          title="商品评价与咨询"
          description="购买评价、苗情咨询都欢迎留言，客服会尽快回复。"
        />
        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-start">
          <div>
            {comments.length > 0 ? (
              <ul className="space-y-5">
                {comments.map((c) => (
                  <li key={c.id} id={`comment-${c.id}`} className="card p-5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-medium text-forest">{c.user.nickname}</span>
                      <time className="text-xs text-ink-faint">{formatDate(c.createdAt, true)}</time>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink">{c.content}</p>
                    {c.replies.length > 0 && (
                      <ul className="mt-3 space-y-2.5 border-l-2 border-forest-mist pl-4">
                        {c.replies.map((r) => (
                          <li key={r.id}>
                            <span className="text-xs font-medium text-forest">{r.user.nickname}</span>
                            <span className="ml-2 text-xs text-ink-faint">{formatDate(r.createdAt, true)}</span>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{r.content}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="暂无评价" description="成为第一个分享苗情与种植体验的人。" />
            )}
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(commentTotal / COMMENT_PAGE_SIZE))}
              basePath={path}
            />
          </div>
          <div className="card p-6">
            <h3 className="text-base font-semibold text-forest">写下你的评价或咨询</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-faint">
              购买评价 / 咨询均在此留言；涉及订单信息请通过客服微信私下沟通，避免泄露隐私。
            </p>
            <div className="mt-4">
              <CommentForm
                targetType="product"
                targetId={product.id}
                path={path}
                placeholder="说说苗情、发货体验，或提出你的疑问…"
                label="发布留言"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function InfoBlock({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-3.5 rounded-lg border border-warm-line bg-cream-paper p-4">
      <span className="mt-0.5 text-forest-moss">{icon}</span>
      <div>
        <p className="text-sm font-medium text-forest">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{text}</p>
      </div>
    </div>
  );
}
