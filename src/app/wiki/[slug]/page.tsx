import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { parseJson } from '@/lib/utils';
import { buildMetadata, breadcrumbJsonLd, articleJsonLd, faqJsonLd } from '@/lib/seo';
import { JsonLd } from '@/components/JsonLd';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ArticleCard, PostCard, ProductCard } from '@/components/cards';
import { FavoriteButton, LikeButton, ReportButton } from '@/components/interactive/buttons';
import { CorrectionForm } from './CorrectionForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const species = await db.species.findUnique({ where: { slug: params.slug } });
  if (!species || species.status !== 'PUBLISHED') {
    return buildMetadata({ title: '品种不存在 - 枫树百科', path: `/wiki/${params.slug}`, noIndex: true });
  }
  const name = species.nameEn ? `${species.nameZh}（${species.nameEn}）` : species.nameZh;
  return buildMetadata({
    title: `${name}品种介绍 - 枫树百科`,
    description:
      species.intro ||
      `${species.nameZh}品种资料：叶形、四季叶色、株型、耐寒性、光照需求与繁殖方式介绍。`,
    path: `/wiki/${species.slug}`,
    seo: species,
    ogImage: species.coverUrl,
    type: 'article',
    modifiedTime: new Date(species.updatedAt).toISOString(),
  });
}

/** 图片画廊：主图大图 + 缩略行（纯 CSS 切换，无客户端 JS） */
function ImageGallery({
  images,
  speciesId,
  nameZh,
}: {
  images: Array<{ id: number; url: string; alt?: string | null; caption?: string | null }>;
  speciesId: number;
  nameZh: string;
}) {
  const list =
    images.length > 0
      ? images
      : [{ id: 0, url: '/images/placeholder-plant.svg', alt: nameZh, caption: null }];
  const gid = `species-gallery-${speciesId}`;
  const css = `
.${gid}-panel { display: none; }
.${gid}-thumb { cursor: pointer; border: 1px solid #D8CFBE; opacity: 0.6; transition: opacity 0.2s, border-color 0.2s; }
.${gid}-thumb:hover { opacity: 1; }
${list
  .map(
    (_, i) => `
#${gid}-${i}:checked ~ .${gid}-main .${gid}-panel-${i} { display: block; }
#${gid}-${i}:checked ~ .${gid}-thumbs .${gid}-thumb-${i} { border-color: #B23A2E; opacity: 1; }`,
  )
  .join('')}
`;

  return (
    <div>
      <style>{css}</style>
      {list.map((img, i) => (
        <input
          key={img.id}
          type="radio"
          name={gid}
          id={`${gid}-${i}`}
          defaultChecked={i === 0}
          className="sr-only"
          aria-label={`查看图片 ${i + 1}`}
        />
      ))}
      <div className={`${gid}-main overflow-hidden rounded-xl border border-warm-line bg-forest-mist`}>
        {list.map((img, i) => (
          <figure key={img.id} className={`${gid}-panel ${gid}-panel-${i}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.url}
              alt={img.alt || nameZh}
              className="aspect-[4/3] w-full object-cover"
            />
            {img.caption && (
              <figcaption className="border-t border-warm-line bg-cream-paper px-4 py-2.5 text-xs leading-relaxed text-ink-faint">
                {img.caption}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      {list.length > 1 && (
        <div className={`${gid}-thumbs mt-3 flex gap-2.5 overflow-x-auto pb-1`}>
          {list.map((img, i) => (
            <label
              key={img.id}
              htmlFor={`${gid}-${i}`}
              className={`${gid}-thumb ${gid}-thumb-${i} block h-16 w-20 shrink-0 overflow-hidden rounded-md`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={img.alt || `${nameZh} 图 ${i + 1}`}
                className="h-full w-full object-cover"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** 参数分区表格：两列 label-value 行（杂志排版） */
function ParamTable({
  kicker,
  title,
  rows,
}: {
  kicker: string;
  title: string;
  rows: Array<[string, string | null | undefined]>;
}) {
  return (
    <section className="card p-6">
      <p className="label-en">{kicker}</p>
      <h2 className="mt-1.5 text-xl font-semibold text-forest">{title}</h2>
      <dl className="mt-4 divide-y divide-warm-line">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[4.5rem_1fr] gap-4 py-3 sm:grid-cols-[6.5rem_1fr]">
            <dt className="text-xs font-medium leading-6 text-ink-faint">{label}</dt>
            <dd className="text-sm leading-6 text-ink">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function SpeciesDetailPage({ params }: { params: { slug: string } }) {
  const species = await db.species.findUnique({
    where: { slug: params.slug },
    include: {
      images: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
      products: {
        where: { status: 'ON_SALE' },
        orderBy: { salesCount: 'desc' },
        include: {
          skus: { where: { status: 'ACTIVE' }, orderBy: { price: 'asc' } },
          species: true,
        },
      },
      posts: {
        where: { status: 'VISIBLE' },
        orderBy: { lastActivityAt: 'desc' },
        take: 5,
        include: { user: true, category: true, images: { take: 1 } },
      },
    },
  });

  if (!species || species.status !== 'PUBLISHED') notFound();

  const path = `/wiki/${species.slug}`;
  const faq = parseJson<Array<{ q: string; a: string }>>(species.faq, []);

  // 相关商品：本品种在售商品优先，不足 4 个补推荐在售商品
  const ownProducts = species.products.slice(0, 4);
  const relatedProducts =
    ownProducts.length < 4
      ? [
          ...ownProducts,
          ...(await db.product.findMany({
            where: {
              status: 'ON_SALE',
              isRecommended: true,
              id: { notIn: ownProducts.map((p) => p.id) },
            },
            orderBy: { salesCount: 'desc' },
            include: {
              skus: { where: { status: 'ACTIVE' }, orderBy: { price: 'asc' } },
              species: true,
            },
            take: 4 - ownProducts.length,
          })),
        ]
      : ownProducts;

  // 相关讨论：本品种相关帖子优先，不足时取社区最新可见帖
  const relatedPosts =
    species.posts.length > 0
      ? species.posts.slice(0, 3)
      : await db.post.findMany({
          where: { status: 'VISIBLE' },
          orderBy: { lastActivityAt: 'desc' },
          include: { user: true, category: true, images: { take: 1 } },
          take: 3,
        });

  const user = await getCurrentUser();
  const [relatedArticles, likeRow, favRow, likesCount] = await Promise.all([
    db.article.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      include: { category: true },
      take: 3,
    }),
    user
      ? db.like.findUnique({
          where: {
            userId_targetType_targetId: { userId: user.id, targetType: 'species', targetId: species.id },
          },
        })
      : null,
    user
      ? db.favorite.findUnique({
          where: {
            userId_targetType_targetId: { userId: user.id, targetType: 'species', targetId: species.id },
          },
        })
      : null,
    db.like.count({ where: { targetType: 'species', targetId: species.id } }),
  ]);

  await db.species.update({ where: { id: species.id }, data: { views: { increment: 1 } } });

  const jsonLd = [
    breadcrumbJsonLd([
      { name: '首页', path: '/' },
      { name: '枫树百科', path: '/wiki' },
      { name: species.nameZh, path },
    ]),
    articleJsonLd({
      title: `${species.nameZh}品种介绍`,
      description: species.intro || `${species.nameZh}品种资料与养护要点。`,
      path,
      cover: species.coverUrl,
      updatedAt: species.updatedAt,
      authorName: '枫友圈编辑部',
    }),
    ...(faq.length > 0 ? [faqJsonLd(faq)] : []),
  ];

  return (
    <div className="container-site py-10">
      <JsonLd data={jsonLd} />

      <nav aria-label="面包屑" className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
        <Link href="/" className="hover:text-forest">首页</Link>
        <span aria-hidden>/</span>
        <Link href="/wiki" className="hover:text-forest">枫树百科</Link>
        <span aria-hidden>/</span>
        <span className="text-ink-soft">{species.nameZh}</span>
      </nav>

      <header className="mt-6 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2.5">
          {species.verificationStatus === 'PENDING' && <span className="badge-warn">资料待核实</span>}
          {species.verificationStatus === 'VERIFIED' && <span className="badge-forest">已核实</span>}
          {species.verificationStatus === 'CORRECTING' && <span className="badge-gold">纠错处理中</span>}
          {species.isRecommended && <span className="badge-maple">推荐品种</span>}
        </div>
        <h1 className="mt-4 text-3xl font-bold leading-tight text-forest sm:text-4xl">{species.nameZh}</h1>
        {species.nameEn && (
          <p className="mt-2 font-display text-xl italic text-ink-soft">{species.nameEn}</p>
        )}
        {species.verificationStatus === 'PENDING' && species.sourceNote && (
          <p className="mt-4 rounded-lg border border-gold/30 bg-[#F6EEDC]/70 px-4 py-3 text-xs leading-relaxed text-[#8A6D25]">
            {species.sourceNote}
          </p>
        )}
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        <ImageGallery images={species.images} speciesId={species.id} nameZh={species.nameZh} />

        <ParamTable
          kicker="Basic Profile"
          title="品种档案"
          rows={[
            ['别名', species.alias],
            ['学名', species.scientificName],
            ['科属', [species.family, species.genus].filter(Boolean).join(' ') || null],
            ['来源', species.origin],
          ]}
        />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <ParamTable
          kicker="Morphology"
          title="形态特征"
          rows={[
            ['叶形', species.leafTrait],
            ['春叶色', species.springColor],
            ['夏叶色', species.summerColor],
            ['秋叶色', species.autumnColor],
            ['枝条', species.branchTrait],
            ['生长习性', species.growthHabit],
            ['株型', species.plantShape],
          ]}
        />
        <ParamTable
          kicker="Cultivation"
          title="栽培参数"
          rows={[
            ['适宜环境', species.suitableEnv],
            ['耐寒性', species.hardiness],
            ['光照需求', species.lightNeed],
            ['生长速度', species.growthRate],
            ['养护难度', species.careDifficulty],
            ['繁殖方式', species.propagation],
            ['组培特性', species.tissueCulture],
          ]}
        />
      </div>

      {species.intro && (
        <section className="mt-12">
          <p className="label-en">Overview</p>
          <h2 className="mt-1.5 text-2xl font-semibold text-forest">品种介绍</h2>
          <p className="mt-4 max-w-prose text-[15px] leading-[1.95] text-ink">{species.intro}</p>
        </section>
      )}

      {faq.length > 0 && (
        <section className="mt-12">
          <p className="label-en">FAQ</p>
          <h2 className="mt-1.5 text-2xl font-semibold text-forest">常见问题</h2>
          <div className="card mt-5 divide-y divide-warm-line p-6 sm:p-8">
            {faq.map((item, i) => (
              <div key={i} className={i === 0 ? '' : 'pt-6'}>
                <p className="flex gap-2.5 text-sm font-semibold leading-relaxed text-forest">
                  <span className="font-display text-maple">Q</span>
                  {item.q}
                </p>
                <p className="mt-2 flex gap-2.5 text-sm leading-[1.9] text-ink-soft">
                  <span className="font-display text-forest-moss">A</span>
                  <span>{item.a}</span>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-3 border-y border-warm-line py-5">
        <FavoriteButton targetType="species" targetId={species.id} initialFavorited={!!favRow} path={path} />
        <LikeButton
          targetType="species"
          targetId={species.id}
          initialLiked={!!likeRow}
          initialCount={likesCount}
          path={path}
        />
        <span className="text-xs text-ink-faint">浏览 {species.views + 1}</span>
        <span className="ml-auto">
          <ReportButton targetType="species" targetId={species.id} path={path} />
        </span>
      </div>

      <section className="card mt-8 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label-en">Corrections</p>
            <h2 className="mt-1.5 text-xl font-semibold text-forest">纠错与补充</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              发现资料有误或可以补充？提交后由编辑部核实更新。
            </p>
          </div>
        </div>
        <div className="mt-5">
          {user ? (
            <CorrectionForm speciesId={species.id} path={path} />
          ) : (
            <p className="text-sm text-ink-soft">
              登录后可纠错补充，
              <Link href={`/login?redirect=${encodeURIComponent(path)}`} className="link-grow text-maple">
                去登录
              </Link>
            </p>
          )}
        </div>
      </section>

      <section className="mt-14">
        <SectionHeader
          kicker="Shop"
          title="相关商品"
          description={`与「${species.nameZh}」相关的在售组培苗与园艺产品。`}
          more="/shop"
          moreLabel="进入商城"
        />
        {relatedProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <EmptyState title="暂无在售商品" description="商品上架后会在这里展示。" />
        )}
      </section>

      {relatedArticles.length > 0 && (
        <section className="mt-14">
          <SectionHeader
            kicker="Care Guide"
            title="相关文章"
            description="种植养护知识，帮助你把品种资料变成养护行动。"
            more="/guide"
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedArticles.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}

      {relatedPosts.length > 0 && (
        <section className="mt-14">
          <SectionHeader
            kicker="Community"
            title="相关讨论"
            description="社区里关于这个品种的交流与经验分享。"
            more="/forum"
            moreLabel="进入社区"
          />
          <div className="grid gap-5 lg:grid-cols-3">
            {relatedPosts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
