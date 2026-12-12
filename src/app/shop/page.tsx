import Link from 'next/link';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { ProductCard } from '@/components/cards';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { key: '', label: '综合' },
  { key: 'sales', label: '销量' },
  { key: 'price_asc', label: '价格从低到高' },
  { key: 'price_desc', label: '价格从高到低' },
  { key: 'new', label: '最新上架' },
] as const;

type SortKey = 'sales' | 'price_asc' | 'price_desc' | 'new';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: { category?: string; q?: string };
}): Promise<Metadata> {
  const category = searchParams.category
    ? await db.category.findUnique({ where: { type_slug: { type: 'shop', slug: searchParams.category } } })
    : null;
  const q = searchParams.q?.trim();
  return buildMetadata({
    title: q ? `搜索「${q}」` : category ? category.name : '植物商城',
    description:
      category?.seoDescription ||
      category?.description ||
      '亿园生态自营组培枫树苗与园艺产品：日本枫树、组培枫树苗、盆景素材，规格齐全，苗情透明，支持直播间选购。',
    path: '/shop',
    seo: category,
  });
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: { category?: string; q?: string; sort?: string; page?: string };
}) {
  const categorySlug = searchParams.category?.trim() || '';
  const q = searchParams.q?.trim() || '';
  const sort = (SORT_OPTIONS.some((s) => s.key === searchParams.sort) ? searchParams.sort : '') as SortKey | '';
  const page = Math.max(1, Number(searchParams.page) || 1);

  const [categories, currentCategory] = await Promise.all([
    db.category.findMany({
      where: { type: 'shop', status: 'ACTIVE' },
      orderBy: { sortOrder: 'asc' },
    }),
    categorySlug
      ? db.category.findUnique({ where: { type_slug: { type: 'shop', slug: categorySlug } } })
      : Promise.resolve(null),
  ]);

  const where = {
    status: 'ON_SALE',
    ...(currentCategory ? { categoryId: currentCategory.id } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { subtitle: { contains: q } }] } : {}),
  };

  const orderBy =
    sort === 'price_asc'
      ? [{ priceFrom: 'asc' as const }]
      : sort === 'price_desc'
        ? [{ priceFrom: 'desc' as const }]
        : sort === 'new'
          ? [{ createdAt: 'desc' as const }]
          : [{ salesCount: 'desc' as const }];

  const [total, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy,
      include: {
        skus: { where: { status: 'ACTIVE' }, orderBy: { price: 'asc' } },
        species: true,
      },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="container-site py-10">
      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: '植物商城' }]} />

      <SectionHeader
        className="mt-6"
        kicker="Plant Shop"
        title={currentCategory ? currentCategory.name : '植物商城'}
        description={
          currentCategory?.description ||
          '亿园生态自营苗木与园艺产品，组培繁育、品种纯正、规格齐全，所有商品实物拍摄、苗情透明。'
        }
      />

      {/* 分类导航 */}
      <div className="flex flex-wrap gap-2.5">
        <Link href="/shop" className={cn('chip', !categorySlug && 'border-forest/50 bg-forest-mist text-forest')}>
          全部商品
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/shop?category=${c.slug}`}
            className={cn('chip', categorySlug === c.slug && 'border-forest/50 bg-forest-mist text-forest')}
          >
            {c.name}
          </Link>
        ))}
      </div>

      {/* 当前分类说明卡片 */}
      {currentCategory?.description && (
        <div className="card mt-6 flex flex-wrap items-center gap-4 bg-forest-mist/40 p-5">
          {currentCategory.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentCategory.coverUrl}
              alt={currentCategory.name}
              className="h-16 w-16 rounded-md object-cover"
            />
          )}
          <div>
            <h2 className="text-base font-semibold text-forest">{currentCategory.name}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{currentCategory.description}</p>
          </div>
        </div>
      )}

      {/* 排序 + 搜索 */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-warm-line py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-faint">排序：</span>
          {SORT_OPTIONS.map((s) => {
            const href = new URLSearchParams();
            if (categorySlug) href.set('category', categorySlug);
            if (q) href.set('q', q);
            if (s.key) href.set('sort', s.key);
            const qs = href.toString();
            return (
              <Link
                key={s.key || 'default'}
                href={`/shop${qs ? `?${qs}` : ''}`}
                className={cn(
                  'text-sm transition-colors',
                  sort === s.key ? 'font-medium text-maple' : 'text-ink-soft hover:text-forest',
                )}
              >
                {s.label}
              </Link>
            );
          })}
        </div>
        <form method="get" action="/shop" className="flex items-center gap-2">
          {categorySlug && <input type="hidden" name="category" value={categorySlug} />}
          {sort && <input type="hidden" name="sort" value={sort} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="搜索商品名称"
            className="input w-52 py-2"
            aria-label="搜索商品"
          />
          <button type="submit" className="btn-ghost btn-sm">搜索</button>
        </form>
      </div>

      {/* 商品网格 */}
      {products.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <EmptyState
            title={q ? `没有找到与「${q}」相关的商品` : '该分类暂无在售商品'}
            description={q ? '换个关键词试试，或浏览全部商品。' : '商品上架后会第一时间展示在这里。'}
            action={<Link href="/shop" className="btn-primary">浏览全部商品</Link>}
          />
        </div>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        basePath="/shop"
        query={{ category: categorySlug || undefined, q: q || undefined, sort: sort || undefined }}
      />
    </div>
  );
}
