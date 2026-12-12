import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { getSiteConfig } from '@/lib/settings';
import { buildMetadata, breadcrumbJsonLd } from '@/lib/seo';
import { JsonLd } from '@/components/JsonLd';
import { MarkdownBody } from '@/components/MarkdownBody';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';
import { ConsultButton } from '@/components/shop/ConsultButton';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await db.page.findUnique({ where: { slug: 'contact' } });
  return buildMetadata({
    title: page?.title || '联系我们',
    description: page?.summary,
    path: '/contact',
    seo: page,
    ogImage: page?.coverUrl,
  });
}

export default async function ContactPage() {
  const [page, config] = await Promise.all([
    db.page.findUnique({ where: { slug: 'contact' } }),
    getSiteConfig(),
  ]);
  if (!page || page.status !== 'PUBLISHED') notFound();

  const cards = [
    config.phone && { label: '电话', value: config.phone, href: `tel:${config.phone}` },
    config.email && { label: '邮箱', value: config.email, href: `mailto:${config.email}` },
    config.address && { label: '地址', value: config.address },
    (config.douyinName || config.douyinUrl) && {
      label: '官方抖音',
      value: config.douyinName || '官方抖音号',
      href: config.douyinUrl || undefined,
      external: true,
    },
    { label: '工作时间', value: '周一至周日 9:00-18:00，非工作时间可留言，客服会尽快回复。' },
  ].filter(Boolean) as Array<{ label: string; value: string; href?: string; external?: boolean }>;

  return (
    <div className="container-site py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: '首页', path: '/' }, { name: page.title, path: '/contact' }])} />

      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: page.title }]} />

      <section className="mt-6">
        <SectionHeader
          kicker="Contact Us"
          title={page.title}
          description={page.summary || '欢迎咨询品种选购、合作与社区共建。'}
        />
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        {/* 联系方式 */}
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((card) => (
              <div key={card.label} className="card p-5">
                <p className="label-en">{card.label}</p>
                {card.href ? (
                  <a
                    href={card.href}
                    {...(card.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="mt-2 block text-sm font-medium text-forest hover:text-maple"
                  >
                    {card.value}
                  </a>
                ) : (
                  <p className="mt-2 text-sm font-medium text-forest">{card.value}</p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-8 max-w-prose">
            <MarkdownBody content={page.content} />
          </div>
        </div>

        {/* 微信二维码 + 在线咨询 */}
        <div className="card p-6 text-center">
          <p className="label-en">WeChat</p>
          <h2 className="mt-2 text-lg font-semibold text-forest">微信在线咨询</h2>
          {config.wechatQr ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={config.wechatQr}
                alt="客服微信二维码"
                className="mx-auto mt-4 h-44 w-44 rounded-md border border-warm-line bg-cream-paper p-1.5"
              />
              <p className="mt-2 text-xs text-ink-faint">{config.wechatName || '扫码添加客服微信'}</p>
            </>
          ) : (
            <p className="mt-4 text-sm leading-relaxed text-ink-soft">
              微信二维码可在后台「站点配置」中上传，届时扫码即可添加客服。
            </p>
          )}
          <div className="mt-5">
            <ConsultButton path="/contact" label="在线咨询" className="btn-maple w-full" />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-faint">
            咨询品种选购、苗情规格、批发合作等事宜，客服会一对一解答。
          </p>
        </div>
      </div>
    </div>
  );
}
