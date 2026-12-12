import Link from 'next/link';
import { db } from '@/lib/db';
import { getBanners, getHomeModules, getSiteConfig, moduleConfig } from '@/lib/settings';
import { truncate } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ArticleCard, PostCard, ProductCard, PostTypeBadge } from '@/components/cards';
import { HeroCarousel } from '@/components/site/HeroCarousel';

export const dynamic = 'force-dynamic';

interface ModuleSection {
  key: string;
  node: React.ReactNode;
}

export default async function HomePage() {
  const [config, modules, banners] = await Promise.all([
    getSiteConfig(),
    getHomeModules(),
    getBanners('HOME_HERO'),
  ]);

  const [
    hotSpecies,
    latestSpecies,
    careCategories,
    latestArticles,
    hotPosts,
    identifyPosts,
    recommendedProducts,
    nurseryPage,
    hotSearchSetting,
  ] = await Promise.all([
    db.species.findMany({
      where: { status: 'PUBLISHED', isRecommended: true },
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
      take: 6,
    }),
    db.species.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { updatedAt: 'desc' },
      take: 4,
    }),
    db.category.findMany({
      where: { type: 'guide', status: 'ACTIVE' },
      orderBy: { sortOrder: 'asc' },
      take: 10,
    }),
    db.article.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      include: { category: true },
      take: 6,
    }),
    db.post.findMany({
      where: { status: 'VISIBLE' },
      orderBy: { lastActivityAt: 'desc' },
      include: { user: true, category: true, images: { take: 1 } },
      take: 6,
    }),
    db.post.findMany({
      where: { status: 'VISIBLE', type: 'IDENTIFY' },
      orderBy: { createdAt: 'desc' },
      include: { user: true, images: { take: 3 } },
      take: 4,
    }),
    db.product.findMany({
      where: { status: 'ON_SALE', isRecommended: true },
      orderBy: { salesCount: 'desc' },
      include: { skus: { where: { status: 'ACTIVE' }, orderBy: { price: 'asc' } }, species: true },
      take: 4,
    }),
    db.page.findUnique({ where: { slug: 'nursery' } }),
    db.siteSetting.findUnique({ where: { key: 'hot_searches' } }),
  ]);

  const hotSearches: string[] = moduleConfig<string[]>(hotSearchSetting?.value, []).slice(0, 10);
  const topicLinks = [
    ...latestArticles.map((a) => ({ label: a.title, href: `/guide/${a.slug}` })),
    ...latestSpecies.map((s) => ({ label: `${s.nameZh}怎么养`, href: `/wiki/${s.slug}` })),
  ].slice(0, 8);

  // 首页模块（后台可控制显示 / 排序 / 标题）
  const sectionMap: Record<string, ModuleSection> = {
    hero: {
      key: 'hero',
      node: <HeroCarousel banners={banners} />,
    },
    hot_species: {
      key: 'hot_species',
      node: (
        <section className="container-site py-16">
          <SectionHeader
            kicker="Featured Cultivars"
            title="热门品种推荐"
            description="编辑精选的高人气日本枫树品种，适合庭院造景与盆景栽培。品种资料持续核实完善中。"
            more="/wiki"
            moreLabel="全部品种"
          />
          {hotSpecies.length > 0 ? (
            <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-6">
              {hotSpecies.map((s) => (
                <SpeciesMiniCard key={s.id} species={s} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="暂无推荐品种"
              description="管理员可在后台「品种百科管理」中设置推荐品种。"
            />
          )}
        </section>
      ),
    },
    wiki: {
      key: 'wiki',
      node: (
        <section className="border-y border-warm-line bg-cream-paper/70 py-16">
          <div className="container-site">
            <SectionHeader
              kicker="Maple Encyclopedia"
              title="枫树百科"
              description="完整的枫树品种数据库：叶色变化、生长习性、耐寒性、繁殖方式，一查便知。"
              more="/wiki"
            />
            <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
              <div className="grid gap-5 sm:grid-cols-2">
                {latestSpecies.map((s) => (
                  <SpeciesMiniCard key={s.id} species={s} layout="row" />
                ))}
              </div>
              <div className="card flex flex-col justify-between p-6">
                <div>
                  <p className="label-en">Quick Answers</p>
                  <h3 className="mt-2 text-lg font-semibold text-forest">枫树品种怎么选？</h3>
                  <ul className="mt-4 space-y-3 text-sm text-ink-soft">
                    <li className="flex gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" />
                      <Link href="/wiki?filter=beginner" className="link-grow">新手适合养哪些枫树品种？</Link>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" />
                      <Link href="/wiki?filter=autumn" className="link-grow">哪些品种秋色最出色？</Link>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" />
                      <Link href="/wiki?filter=container" className="link-grow">阳台盆栽选什么株型？</Link>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" />
                      <Link href="/wiki?filter=hardy" className="link-grow">耐寒性如何判断？</Link>
                    </li>
                  </ul>
                </div>
                <Link href="/wiki" className="btn-ghost mt-6 w-full">进入品种百科 →</Link>
              </div>
            </div>
          </div>
        </section>
      ),
    },
    care: {
      key: 'care',
      node: (
        <section className="container-site py-16">
          <SectionHeader
            kicker="Care Guide"
            title="种植养护知识"
            description="从浇水、光照、土壤到修剪与病虫害防治，系统的枫树养护教程。"
            more="/guide"
          />
          <div className="mb-8 flex flex-wrap gap-2.5">
            {careCategories.map((c) => (
              <Link key={c.id} href={`/guide?category=${c.slug}`} className="chip">
                {c.name}
              </Link>
            ))}
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {latestArticles.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      ),
    },
    community: {
      key: 'community',
      node: (
        <section className="border-y border-warm-line bg-forest-mist/30 py-16">
          <div className="container-site">
            <SectionHeader
              kicker="Community"
              title="社区热门话题"
              description="晒树、问答、品种鉴定——与万千植物爱好者一起交流成长。"
              more="/forum"
            />
            <div className="grid gap-5 lg:grid-cols-2">
              {hotPosts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          </div>
        </section>
      ),
    },
    identify: {
      key: 'identify',
      node: (
        <section className="container-site py-16">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:items-start">
            <div>
              <SectionHeader kicker="Identify" title="品种鉴定专区" />
              <p className="text-sm leading-[1.9] text-ink-soft">
                不确定手里的枫树是什么品种？上传叶片、枝条与树形照片，社区里的资深爱好者会帮你一起辨认。
                鉴定结果仅供参考，最终品种认定请以专业资料为准。
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/identify" className="btn-maple">发起鉴定</Link>
                <Link href="/forum/cultivation" className="btn-ghost">看看大家的鉴定</Link>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {identifyPosts.length > 0 ? (
                identifyPosts.map((p) => (
                  <Link key={p.id} href={`/post/${p.id}`} className="card card-hover overflow-hidden">
                    <div className="aspect-[4/3] overflow-hidden bg-forest-mist">
                      {p.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.images[0].url} alt={p.title} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src="/images/placeholder-plant.svg" alt="" loading="lazy" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="p-4">
                      <PostTypeBadge type={p.type} />
                      <h3 className="mt-2 line-clamp-1 text-sm font-semibold text-forest">{p.title}</h3>
                      <p className="mt-1 text-xs text-ink-faint">
                        {p.user.nickname} · {p.commentsCount} 人参与讨论
                      </p>
                    </div>
                  </Link>
                ))
              ) : (
                <EmptyState title="暂无鉴定帖" description="成为第一个发起品种鉴定的人。" />
              )}
            </div>
          </div>
        </section>
      ),
    },
    products: {
      key: 'products',
      node: (
        <section className="border-y border-warm-line bg-cream-paper/70 py-16">
          <div className="container-site">
            <SectionHeader
              kicker="Shop"
              title="精选商品"
              description="亿园生态自营组培枫树苗与园艺产品，规格齐全，支持直播间选购。"
              more="/shop"
              moreLabel="进入商城"
            />
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              {recommendedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      ),
    },
    nursery: {
      key: 'nursery',
      node: (
        <section className="container-site py-16">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-warm-line shadow-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/hero-2.svg" alt="亿园生态苗圃基地" className="aspect-[4/3] w-full object-cover" />
            </div>
            <div>
              <SectionHeader kicker="Our Nursery" title="苗圃与企业展示" />
              <p className="text-sm leading-[1.9] text-ink-soft">
                {nurseryPage?.summary ||
                  '亿园生态农业有限公司拥有专业苗圃基地与组培繁殖生产线，专注日本枫树品种的繁育、推广与销售。'}
              </p>
              <div className="mt-6 grid grid-cols-3 gap-4">
                <Stat label="品种资源" value="持续扩充" />
                <Stat label="组培繁育" value="自研生产" />
                <Stat label="品质保障" value="实景实拍" />
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/nursery" className="btn-primary">参观苗圃</Link>
                <Link href="/about" className="btn-ghost">了解企业</Link>
              </div>
            </div>
          </div>
        </section>
      ),
    },
    live: {
      key: 'live',
      node: (
        <section className="container-site pb-16">
          <div className="relative overflow-hidden rounded-2xl border border-forest/15 bg-forest-deep">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/live-cover.svg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
            <div className="relative z-10 flex flex-col items-start gap-6 p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="label-en text-gold">Douyin Live</p>
                <h2 className="mt-3 text-2xl font-bold text-cream sm:text-3xl">{config.liveTitle}</h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-cream/75">
                  {config.liveStatus === 'LIVE'
                    ? '直播正在进行中，欢迎进入直播间交流选购。'
                    : '关注官方抖音号，直播开播第一时间收到提醒，直播间专属优惠不错过。'}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <a
                  href={config.douyinLiveUrl || '/live'}
                  target={config.douyinLiveUrl ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  className="btn bg-maple text-white hover:bg-maple-bright"
                >
                  {config.liveStatus === 'LIVE' ? '进入直播间' : '查看直播间'}
                </a>
                <Link href="/live" className="btn-light">了解更多</Link>
              </div>
            </div>
          </div>
        </section>
      ),
    },
    seo: {
      key: 'seo',
      node: (
        <section className="border-t border-warm-line bg-cream py-16">
          <div className="container-site">
            <SectionHeader
              kicker="Explore"
              title="大家都在搜"
              description="围绕日本枫树的核心知识主题，帮助你快速找到答案。"
            />
            <div className="flex flex-wrap gap-2.5">
              {(hotSearches.length > 0
                ? hotSearches.map((q) => ({ label: q, href: `/search?q=${encodeURIComponent(q)}` }))
                : topicLinks
              ).map((item) => (
                <Link key={item.href + item.label} href={item.href} className="chip">
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <p className="label-en">Latest Articles</p>
                <ul className="mt-4 divide-y divide-warm-line">
                  {latestArticles.map((a) => (
                    <li key={a.id} className="py-3.5">
                      <Link href={`/guide/${a.slug}`} className="group flex items-baseline justify-between gap-6">
                        <span className="line-clamp-1 text-sm text-ink group-hover:text-maple">{a.title}</span>
                        <time className="shrink-0 text-xs text-ink-faint">
                          {a.publishedAt ? new Date(a.publishedAt).toLocaleDateString('zh-CN') : ''}
                        </time>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="card p-6">
                <p className="label-en">Topic Cluster</p>
                <h3 className="mt-2 text-lg font-semibold text-forest">日本枫树知识专题</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                  围绕「日本枫树」建立的完整知识体系：品种图鉴、叶色变化、土壤配置、修剪技巧、病虫害防治与组培苗选购指南，持续更新。
                </p>
                <div className="mt-5 space-y-2.5">
                  {topicLinks.slice(0, 5).map((t) => (
                    <Link key={t.href} href={t.href} className="link-grow block text-sm">
                      {t.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      ),
    },
  };

  const fallbackOrder = [
    'hero', 'hot_species', 'wiki', 'care', 'community', 'identify', 'products', 'nursery', 'live', 'seo',
  ];
  const orderedModules = modules.length > 0
    ? [...modules].sort((a, b) => a.sortOrder - b.sortOrder)
    : fallbackOrder.map((key, i) => ({ key, sortOrder: i, enabled: true, title: '', config: null, id: 0, updatedAt: new Date() }));

  return (
    <div>
      {orderedModules
        .filter((m) => m.enabled !== false && sectionMap[m.key])
        .map((m) => (
          <div key={m.key}>{sectionMap[m.key].node}</div>
        ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-warm-line bg-cream-paper px-4 py-3">
      <p className="text-xs text-ink-faint">{label}</p>
      <p className="mt-1 font-display text-base font-semibold text-forest">{value}</p>
    </div>
  );
}

function SpeciesMiniCard({
  species,
  layout = 'col',
}: {
  species: {
    slug: string;
    nameZh: string;
    nameEn?: string | null;
    coverUrl?: string | null;
    springColor?: string | null;
    autumnColor?: string | null;
    verificationStatus: string;
  };
  layout?: 'col' | 'row';
}) {
  if (layout === 'row') {
    return (
      <Link href={`/wiki/${species.slug}`} className="card card-hover group flex gap-4 overflow-hidden p-3">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-warm-line bg-forest-mist">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={species.coverUrl || '/images/placeholder-plant.svg'}
            alt={species.nameZh}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="min-w-0 py-1">
          <h3 className="text-sm font-semibold text-forest group-hover:text-maple">{species.nameZh}</h3>
          {species.nameEn && <p className="mt-0.5 font-display text-xs italic text-ink-faint">{species.nameEn}</p>}
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">
            {truncate([species.springColor, species.autumnColor].filter(Boolean).join(' · ') || '品种资料完善中', 48)}
          </p>
        </div>
      </Link>
    );
  }
  return (
    <Link href={`/wiki/${species.slug}`} className="card card-hover group overflow-hidden">
      <div className="aspect-square overflow-hidden bg-forest-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={species.coverUrl || '/images/placeholder-plant.svg'}
          alt={species.nameZh}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <div className="p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-forest group-hover:text-maple">{species.nameZh}</h3>
        {species.nameEn && <p className="mt-0.5 line-clamp-1 font-display text-[11px] italic text-ink-faint">{species.nameEn}</p>}
      </div>
    </Link>
  );
}
