import Link from 'next/link';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { getSiteConfig } from '@/lib/settings';
import { buildMetadata } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProductCard } from '@/components/cards';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';
import { LiveClickButton } from '@/components/shop/ConsultButton';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  return buildMetadata({
    title: '抖音直播间',
    description: `${config.liveTitle}：直播间看苗选购、养护答疑与专属优惠，${config.liveStatus === 'LIVE' ? '直播进行中，欢迎进入直播间。' : '关注官方抖音号，开播不错过。'}`,
    path: '/live',
  });
}

const FAQ = [
  {
    q: '直播时间是什么时候？',
    a: '直播一般安排在晚间时段，具体开播时间会在官方抖音号与本页「直播预告」中同步；开播时进入本页点击「进入直播间」即可观看。',
  },
  {
    q: '直播间怎么下单购买？',
    a: '直播间内可直接通过小黄车下单，也可以在直播间看中苗后回到本商城选购对应规格；两边苗情一致、售后政策一致。',
  },
  {
    q: '怎么联系客服咨询苗情？',
    a: '可在直播间评论区留言，或扫描商城页面的客服微信二维码、拨打客服电话咨询；工作时间内客服会尽快回复。',
  },
];

export default async function LivePage() {
  const [config, products] = await Promise.all([
    getSiteConfig(),
    db.product.findMany({
      where: { status: 'ON_SALE', isRecommended: true },
      include: {
        skus: { where: { status: 'ACTIVE' }, orderBy: { price: 'asc' } },
        species: true,
      },
      orderBy: { salesCount: 'desc' },
      take: 4,
    }),
  ]);

  const isLive = config.liveStatus === 'LIVE';
  const isReplay = config.liveStatus === 'REPLAY';
  const cover = config.liveCover || '/images/live-cover.svg';

  return (
    <div className="container-site py-10">
      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: '抖音直播间' }]} />

      {/* 直播卡 */}
      <section className="relative mt-6 overflow-hidden rounded-2xl border border-forest/15 bg-forest-deep">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="relative z-10 flex flex-col items-start gap-8 p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <p className="label-en text-gold">Douyin Live</p>
              {isLive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-maple px-2.5 py-0.5 text-[11px] font-medium text-white">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                  </span>
                  直播中
                </span>
              ) : (
                <span className="badge-neutral">{isReplay ? '精彩回放' : '暂未开播'}</span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold text-cream sm:text-4xl">{config.liveTitle}</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-cream/75">
              {isLive
                ? '直播正在进行中，进入直播间看苗选购、现场答疑，直播间专属优惠不错过。'
                : isReplay
                  ? '直播已结束，进入直播间可观看回放，关注官方抖音号获取下次开播提醒。'
                  : '暂未开播。关注官方抖音号，开播第一时间收到提醒，直播间专属优惠不错过。'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {isLive || isReplay ? (
                <LiveClickButton
                  href={config.douyinLiveUrl || config.douyinUrl || '/live'}
                  path="/live"
                  label={isLive ? '进入直播间' : '观看直播回放'}
                />
              ) : null}
              {config.douyinUrl && (
                <a
                  href={config.douyinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(isLive || isReplay ? 'btn-light' : 'btn bg-maple text-white hover:bg-maple-bright')}
                >
                  关注官方抖音号
                </a>
              )}
            </div>
          </div>

          {/* 直播预告文案区 */}
          <div className="w-full max-w-xs shrink-0 rounded-xl border border-cream/15 bg-forest-deep/60 p-6">
            <p className="text-xs uppercase tracking-label text-gold">Live Schedule</p>
            <h2 className="mt-2.5 text-lg font-semibold text-cream">直播预告</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-cream/70">
              {config.liveTitle}：现场看苗、讲解品种叶色变化与养护要点，直播间下单享专属优惠。
              具体开播时间以官方抖音号通知为准。
            </p>
          </div>
        </div>
      </section>

      {/* 直播推荐商品 */}
      <section className="mt-16">
        <SectionHeader
          kicker="Live Picks"
          title="直播推荐商品"
          description="直播间人气商品，规格齐全，可在直播间或商城直接下单。"
          more="/shop"
          moreLabel="进入商城"
        />
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <EmptyState title="暂无推荐商品" description="商品上架后会同步到直播推荐位。" />
        )}
      </section>

      {/* 常见问题 */}
      <section className="mt-16">
        <SectionHeader
          kicker="FAQ"
          title="直播常见问题"
          description="关于直播时间、下单与客服咨询的高频问题。"
        />
        <div className="max-w-3xl space-y-3">
          {FAQ.map((item) => (
            <details key={item.q} className="card group p-5">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-medium text-forest">
                {item.q}
                <span className="text-ink-faint transition-transform group-open:rotate-45" aria-hidden>＋</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
