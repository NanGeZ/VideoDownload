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
  const page = await db.page.findUnique({ where: { slug: 'terms' } });
  return buildMetadata({
    title: page?.title || '用户协议',
    description: page?.summary,
    path: '/terms',
    seo: page,
  });
}

export default async function TermsPage() {
  const page = await db.page.findUnique({ where: { slug: 'terms' } });
  if (!page || page.status !== 'PUBLISHED') notFound();

  return (
    <div className="container-site py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: '首页', path: '/' }, { name: page.title, path: '/terms' }])} />

      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: page.title }]} />

      <section className="mt-6">
        <SectionHeader
          kicker="Terms of Service"
          title={page.title}
          description={page.summary || '使用枫友圈服务的条款与规则。'}
        />
        <div className="max-w-prose">
          <MarkdownBody content={page.content} />
        </div>
      </section>
    </div>
  );
}
