import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { SpeciesCard } from '@/components/cards';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 12;

type SearchParams = { [key: string]: string | string[] | undefined };

function firstString(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const categorySlug = firstString(searchParams.category)?.trim();
  const category = categorySlug
    ? await db.category.findFirst({ where: { type: 'wiki', slug: categorySlug, status: 'ACTIVE' } })
    : null;

  return buildMetadata({
    title: category ? `${category.name} - 枫树百科` : '日本枫树品种图鉴 - 枫树百科',
    description:
      category?.description ||
      '枫树百科收录日本枫树品种的叶形、四季叶色、株型、生长速度、耐寒性与繁殖方式，支持分类筛选与关键词搜索。',
    path: '/wiki',
  });
}

export default async function WikiListPage({ searchParams }: { searchParams: SearchParams }) {
  const q = firstString(searchParams.q)?.trim() ?? '';
  const categorySlug = firstString(searchParams.category)?.trim() ?? '';
  const page = Math.max(1, parseInt(firstString(searchParams.page) ?? '1', 10) || 1);

  const categories = await db.category.findMany({
    where: { type: 'wiki', status: 'ACTIVE' },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  const activeCategory = categories.find((c) => c.slug === categorySlug) ?? null;

  // 品种与分类之间无外键关联，通过 Tagging/Tag 与分类的 slug / 名称关联筛选
  let categorySpeciesIds: number[] | null = null;
  if (activeCategory) {
    const tags = await db.tag.findMany({
      where: { OR: [{ slug: activeCategory.slug }, { name: activeCategory.name }] },
      select: { id: true },
    });
    const tagIds = tags.map((t) => t.id);
    const taggings = tagIds.length
      ? await db.tagging.findMany({
          where: { targetType: 'species', tagId: { in: tagIds } },
          select: { targetId: true },
        })
      : [];
    categorySpeciesIds = [...new Set(taggings.map((t) => t.targetId))];
  }

  const where = {
    status: 'PUBLISHED',
    ...(q
      ? {
          OR: [{ nameZh: { contains: q } }, { nameEn: { contains: q } }, { alias: { contains: q } }],
        }
      : {}),
    ...(categorySpeciesIds ? { id: { in: categorySpeciesIds } } : {}),
  };

  const [total, species] = await Promise.all([
    db.species.count({ where }),
    db.species.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="container-site py-12">
      <SectionHeader
        kicker="Maple Encyclopedia"
        title="枫树百科"
        description="完整的日本枫树品种数据库：叶形、四季叶色、株型、生长速度、耐寒性、光照需求与繁殖方式，一查便知。资料持续核实完善中。"
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <Link
            href="/wiki"
            className={cn('chip', !activeCategory && 'border-forest/50 bg-forest-mist text-forest')}
          >
            全部品种
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/wiki?category=${c.slug}`}
              className={cn('chip', activeCategory?.id === c.id && 'border-forest/50 bg-forest-mist text-forest')}
            >
              {c.name}
            </Link>
          ))}
        </div>

        <form method="get" action="/wiki" className="flex w-full items-center gap-2 lg:w-80">
          {activeCategory ? <input type="hidden" name="category" value={activeCategory.slug} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="搜索品种名称 / 别名…"
            className="input"
            aria-label="搜索品种"
          />
          <button type="submit" className="btn-primary btn-sm shrink-0">
            搜索
          </button>
        </form>
      </div>

      <p className="mt-6 text-xs text-ink-faint">
        {activeCategory ? `分类：${activeCategory.name} · ` : ''}
        {q ? `关键词：${q} · ` : ''}
        共 {total} 个品种
      </p>

      {species.length > 0 ? (
        <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {species.map((s) => (
            <SpeciesCard key={s.id} species={s} />
          ))}
        </div>
      ) : (
        <div className="mt-5">
          <EmptyState
            title="没有找到匹配的品种"
            description={q || activeCategory ? '换个关键词或分类试试，也可以浏览全部品种。' : '品种资料正在整理上架中。'}
            action={
              q || activeCategory ? (
                <Link href="/wiki" className="btn-ghost btn-sm">
                  查看全部品种
                </Link>
              ) : undefined
            }
          />
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} basePath="/wiki" query={{ q, category: categorySlug }} />
    </section>
  );
}
