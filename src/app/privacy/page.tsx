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
  const page = await db.page.findUnique({ where: { slug: 'privacy' } });
  return buildMetadata({
    title: page?.title || '隐私政策',
    description: page?.summary,
    path: '/privacy',
    seo: page,
  });
}

export default async function PrivacyPage() {
  const page = await db.page.findUnique({ where: { slug: 'privacy' } });
  if (!page || page.status !== 'PUBLISHED') notFound();

  return (
    <div className="container-site py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: '首页', path: '/' }, { name: page.title, path: '/privacy' }])} />

      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: page.title }]} />

      <section className="mt-6">
        <SectionHeader
          kicker="Privacy Policy"
          title={page.title}
          description={page.summary || '我们如何收集、使用与保护您的个人信息。'}
        />
        <div className="max-w-prose">
          <MarkdownBody content={page.content} />
        </div>
      </section>
    </div>
  );
}
