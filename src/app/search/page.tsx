import Link from 'next/link';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { recordEvent } from '@/lib/analytics';
import { buildMetadata } from '@/lib/seo';
import { cn, parseJson, truncate } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: { q?: string };
}): Promise<Metadata> {
  const q = searchParams.q?.trim();
  return buildMetadata({
    title: q ? `搜索「${q}」` : '全站搜索',
    description: q
      ? `在枫友圈搜索「${q}」：品种百科、养护文章、社区帖子与商城商品一站直达。`
      : '搜索枫友圈：日本枫树品种百科、种植养护教程、社区帖子与组培枫树苗商品。',
    path: '/search',
  });
}

const TABS = [
  { key: 'all', label: '综合' },
  { key: 'wiki', label: '品种' },
  { key: 'guide', label: '养护文章' },
  { key: 'forum', label: '社区' },
  { key: 'shop', label: '商品' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

interface ResultItem {
  id: string;
  title: string;
  href: string;
  summary: string;
  badge: string;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: { q?: string; tab?: string };
}) {
  const q = searchParams.q?.trim() || '';
  const tab = (TABS.some((t) => t.key === searchParams.tab) ? searchParams.tab : 'all') as TabKey;

  // 热门搜索词（后台「安全/运营设置」中维护）
  const hotSetting = await getSetting('hot_searches');
  const hotSearches = parseJson<string[]>(hotSetting, []).slice(0, 12);

  let speciesItems: ResultItem[] = [];
  let articleItems: ResultItem[] = [];
  let postItems: ResultItem[] = [];
  let productItems: ResultItem[] = [];
  let speciesTotal = 0;
  let articleTotal = 0;
  let postTotal = 0;
  let productTotal = 0;

  if (q) {
    await recordEvent('SEARCH', { path: `/search?q=${encodeURIComponent(q)}` });

    const [speciesRes, articleRes, postRes, productRes] = await Promise.all([
      Promise.all([
        db.species.count({
          where: {
            status: 'PUBLISHED',
            OR: [{ nameZh: { contains: q } }, { nameEn: { contains: q } }, { alias: { contains: q } }],
          },
        }),
        db.species.findMany({
          where: {
            status: 'PUBLISHED',
            OR: [{ nameZh: { contains: q } }, { nameEn: { contains: q } }, { alias: { contains: q } }],
          },
          orderBy: [{ isRecommended: 'desc' }, { views: 'desc' }],
          take: 6,
        }),
      ]),
      Promise.all([
        db.article.count({
          where: {
            status: 'PUBLISHED',
            OR: [{ title: { contains: q } }, { summary: { contains: q } }],
          },
        }),
        db.article.findMany({
          where: {
            status: 'PUBLISHED',
            OR: [{ title: { contains: q } }, { summary: { contains: q } }],
          },
          orderBy: { publishedAt: 'desc' },
          take: 6,
        }),
      ]),
      Promise.all([
        db.post.count({
          where: {
            status: 'VISIBLE',
            OR: [{ title: { contains: q } }, { content: { contains: q } }],
          },
        }),
        db.post.findMany({
          where: {
            status: 'VISIBLE',
            OR: [{ title: { contains: q } }, { content: { contains: q } }],
          },
          orderBy: { lastActivityAt: 'desc' },
          take: 6,
        }),
      ]),
      Promise.all([
        db.product.count({
          where: {
            status: 'ON_SALE',
            OR: [{ name: { contains: q } }, { subtitle: { contains: q } }],
          },
        }),
        db.product.findMany({
          where: {
            status: 'ON_SALE',
            OR: [{ name: { contains: q } }, { subtitle: { contains: q } }],
          },
          orderBy: { salesCount: 'desc' },
          take: 6,
        }),
      ]),
    ]);

    speciesTotal = speciesRes[0];
    articleTotal = articleRes[0];
    postTotal = postRes[0];
    productTotal = productRes[0];

    speciesItems = speciesRes[1].map((s) => ({
      id: `species-${s.id}`,
      title: s.nameZh,
      href: `/wiki/${s.slug}`,
      summary: truncate([s.intro, s.springColor, s.autumnColor].filter(Boolean).join(' · '), 80) || '品种资料完善中',
      badge: '品种',
    }));
    articleItems = articleRes[1].map((a) => ({
      id: `article-${a.id}`,
      title: a.title,
      href: `/guide/${a.slug}`,
      summary: truncate(a.summary || a.content, 80),
      badge: '养护文章',
    }));
    postItems = postRes[1].map((p) => ({
      id: `post-${p.id}`,
      title: p.title,
      href: `/post/${p.id}`,
      summary: truncate(p.content, 80),
      badge: '社区帖子',
    }));
    productItems = productRes[1].map((p) => ({
      id: `product-${p.id}`,
      title: p.name,
      href: `/product/${p.slug}`,
      summary: truncate(p.subtitle || '', 80) || '查看规格与价格',
      badge: '商品',
    }));
  }

  const total = speciesTotal + articleTotal + postTotal + productTotal;

  const allGroups: Array<{ key: TabKey; anchor: string; title: string; count: number; items: ResultItem[] }> = [
    { key: 'wiki', anchor: 'group-wiki', title: '品种百科', count: speciesTotal, items: speciesItems },
    { key: 'guide', anchor: 'group-guide', title: '养护文章', count: articleTotal, items: articleItems },
    { key: 'forum', anchor: 'group-forum', title: '社区帖子', count: postTotal, items: postItems },
    { key: 'shop', anchor: 'group-shop', title: '商城商品', count: productTotal, items: productItems },
  ];
  const groups = allGroups.filter((g) => tab === 'all' || g.key === tab);

  return (
    <div className="container-site py-10">
      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: '全站搜索' }]} />

      <SectionHeader
        className="mt-6"
        kicker="Search"
        title="全站搜索"
        description="品种百科、养护教程、社区帖子与商城商品，一个关键词全部找到。"
      />

      {/* 搜索框 */}
      <form method="get" action="/search" className="flex max-w-xl items-center gap-2.5">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="搜索品种名、养护问题、商品…"
          className="input py-3"
          aria-label="搜索关键词"
        />
        <button type="submit" className="btn-maple shrink-0">搜索</button>
      </form>

      {q ? (
        <>
          {/* 结果计数 + 分组导航 */}
          <div className="mt-8 flex flex-wrap items-center gap-2.5 border-b border-warm-line pb-4">
            <span className="text-sm text-ink-soft">
              「<span className="font-medium text-forest">{q}</span>」共找到{' '}
              <span className="font-medium text-maple">{total}</span> 条结果
            </span>
            <span className="mx-2 h-4 w-px bg-warm-line" aria-hidden />
            {TABS.map((t) => {
              const params = new URLSearchParams({ q });
              if (t.key !== 'all') params.set('tab', t.key);
              return (
                <Link
                  key={t.key}
                  href={`/search?${params.toString()}`}
                  className={cn('chip', tab === t.key && 'border-forest/50 bg-forest-mist text-forest')}
                >
                  {t.label}
                </Link>
              );
            })}
          </div>

          {total === 0 ? (
            <div className="mt-8">
              <EmptyState
                title={`没有找到与「${q}」相关的内容`}
                description="换个关键词试试，或通过下面的热门搜索浏览。"
              />
            </div>
          ) : (
            <div className="mt-8 space-y-12">
              {groups.map((group) => (
                <section key={group.key} id={group.anchor} className="scroll-mt-24">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h2 className="text-xl font-semibold text-forest">
                      {group.title}
                      <span className="ml-2 text-sm font-normal text-ink-faint">{group.count} 条</span>
                    </h2>
                    {group.count > group.items.length && (
                      <a href={`#${group.anchor}`} className="link-grow text-sm text-ink-soft">
                        查看全部 →
                      </a>
                    )}
                  </div>
                  <ul className="mt-4 divide-y divide-warm-line">
                    {group.items.map((item) => (
                      <li key={item.id} className="py-4">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="badge-forest">{item.badge}</span>
                          <Link href={item.href} className="text-base font-medium text-forest hover:text-maple">
                            {item.title}
                          </Link>
                        </div>
                        {item.summary && (
                          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-soft">{item.summary}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="mt-10">
          <h2 className="text-lg font-semibold text-forest">热门搜索</h2>
          {hotSearches.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {hotSearches.map((word) => (
                <Link key={word} href={`/search?q=${encodeURIComponent(word)}`} className="chip">
                  {word}
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">
              暂无热门搜索推荐，直接输入关键词开始搜索吧。
            </p>
          )}
        </div>
      )}
    </div>
  );
}
