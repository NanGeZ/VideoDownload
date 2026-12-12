import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { buildMetadata, breadcrumbJsonLd } from '@/lib/seo';
import { JsonLd } from '@/components/JsonLd';
import { MarkdownBody } from '@/components/MarkdownBody';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await db.page.findUnique({ where: { slug: 'about' } });
  return buildMetadata({
    title: page?.title || '关于我们',
    description: page?.summary,
    path: '/about',
    seo: page,
    ogImage: page?.coverUrl,
  });
}

const BUSINESSES = [
  {
    title: '日本枫树',
    kicker: 'Japanese Maple',
    text: '精选日本枫树品种资源，从庭院主景到盆景素材，叶色四季变化可观，品种资料持续核实完善。',
  },
  {
    title: '组培枫树苗',
    kicker: 'Tissue Culture',
    text: '自研组培快繁生产线，品种纯正、供应稳定，出圃统一分级，让每一棵苗都苗情透明。',
  },
  {
    title: '品种推广',
    kicker: 'Cultivar Promotion',
    text: '与苗圃同行、园艺机构合作推广优良品种，提供品种资料、实景图片与栽培建议支持。',
  },
  {
    title: '社区运营',
    kicker: 'Community',
    text: '运营植物爱好者社区「枫友圈」：品种百科、养护教程、品种鉴定与交流论坛，让种植更简单。',
  },
];

export default async function AboutPage() {
  const page = await db.page.findUnique({ where: { slug: 'about' } });
  if (!page || page.status !== 'PUBLISHED') notFound();

  // 数据条使用真实计数，不展示虚构数字
  const [speciesCount, postCount, productCount] = await Promise.all([
    db.species.count({ where: { status: 'PUBLISHED' } }),
    db.post.count({ where: { status: 'VISIBLE' } }),
    db.product.count({ where: { status: 'ON_SALE' } }),
  ]);

  return (
    <div className="container-site py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: '首页', path: '/' }, { name: page.title, path: '/about' }])} />

      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: page.title }]} />

      {/* 品牌 Hero */}
      <section className="relative mt-6 overflow-hidden rounded-2xl border border-warm-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/hero-1.svg" alt="" className="aspect-[21/9] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-forest-deep/80 via-forest-deep/50 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-center px-8 sm:px-12">
          <p className="label-en text-gold">About Us</p>
          <h1 className="mt-3 text-3xl font-bold text-cream sm:text-5xl">{page.title}</h1>
          <p className="mt-4 max-w-xl font-display text-base italic leading-relaxed text-cream/85 sm:text-lg">
            让每一位植物爱好者都能找到属于自己的绿色世界。
          </p>
        </div>
      </section>

      {/* 公司简介 */}
      <section className="mt-14">
        <SectionHeader kicker="Our Story" title={page.summary || '公司简介'} />
        <div className="max-w-prose">
          <MarkdownBody content={page.content} />
        </div>
      </section>

      {/* 主营业务 */}
      <section className="mt-16">
        <SectionHeader
          kicker="What We Do"
          title="主营业务"
          description="从品种繁育到社区内容，围绕日本枫树构建完整的知识与产品服务体系。"
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BUSINESSES.map((b) => (
            <div key={b.title} className="card card-hover p-6">
              <p className="label-en">{b.kicker}</p>
              <h3 className="mt-2.5 text-lg font-semibold text-forest">{b.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 数据条（真实计数） */}
      <section className="mt-16">
        <div className="grid gap-5 rounded-2xl border border-warm-line bg-forest-mist/40 p-8 sm:grid-cols-3">
          <div className="text-center">
            <p className="font-display text-3xl font-bold text-forest">{speciesCount}</p>
            <p className="mt-2 text-sm text-ink-soft">品种百科 · 个品种</p>
          </div>
          <div className="text-center">
            <p className="font-display text-3xl font-bold text-forest">{postCount}</p>
            <p className="mt-2 text-sm text-ink-soft">社区 · 篇帖子</p>
          </div>
          <div className="text-center">
            <p className="font-display text-3xl font-bold text-forest">{productCount}</p>
            <p className="mt-2 text-sm text-ink-soft">商城 · 款商品</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mt-16 rounded-2xl border border-forest/15 bg-forest-deep px-8 py-12 text-center">
        <h2 className="text-2xl font-bold text-cream sm:text-3xl">开始你的枫树之旅</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-cream/75">
          查阅品种百科了解叶色变化，泡社区交流养护心得，或直接到商城挑选一棵心仪的枫树苗。
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className="btn bg-maple text-white hover:bg-maple-bright">逛商城</Link>
          <Link href="/wiki" className="btn-light">品种百科</Link>
          <Link href="/forum" className="btn-light">交流社区</Link>
        </div>
      </section>
    </div>
  );
}
