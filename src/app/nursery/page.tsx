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
  const page = await db.page.findUnique({ where: { slug: 'nursery' } });
  return buildMetadata({
    title: page?.title || '苗圃基地',
    description: page?.summary,
    path: '/nursery',
    seo: page,
    ogImage: page?.coverUrl,
  });
}

export default async function NurseryPage() {
  const page = await db.page.findUnique({ where: { slug: 'nursery' } });
  if (!page || page.status !== 'PUBLISHED') notFound();

  return (
    <div className="container-site py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: '首页', path: '/' }, { name: page.title, path: '/nursery' }])} />

      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: page.title }]} />

      {/* 苗圃大图 */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-warm-line shadow-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/hero-2.svg" alt="亿园生态苗圃基地" className="aspect-[21/9] w-full object-cover" />
      </section>

      <section className="mt-12">
        <SectionHeader
          kicker="Our Nursery"
          title={page.title}
          description={page.summary || '专业苗圃基地，实景实拍，苗情透明。'}
        />
        <div className="max-w-prose">
          <MarkdownBody content={page.content} />
        </div>
      </section>
    </div>
  );
}
