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
  const page = await db.page.findUnique({ where: { slug: 'technology' } });
  return buildMetadata({
    title: page?.title || '组培技术介绍',
    description: page?.summary,
    path: '/technology',
    seo: page,
    ogImage: page?.coverUrl,
  });
}

const STEPS = [
  {
    step: '01',
    title: '母株筛选',
    text: '优选性状稳定、观赏性突出的母本材料，确保品种纯正、来源可溯。',
  },
  {
    step: '02',
    title: '培养扩繁',
    text: '无菌组培车间内继代扩繁，标准化培养基与环境控制，繁殖系数高、供应稳定。',
  },
  {
    step: '03',
    title: '驯化炼苗',
    text: '出瓶后逐步过渡到自然环境，控温控湿炼苗，促进根系健壮、提高移栽成活率。',
  },
  {
    step: '04',
    title: '出圃分级',
    text: '按苗高、分枝与根系状况统一分级，带土保湿包装，苗情透明、规格清晰。',
  },
];

export default async function TechnologyPage() {
  const page = await db.page.findUnique({ where: { slug: 'technology' } });
  if (!page || page.status !== 'PUBLISHED') notFound();

  return (
    <div className="container-site py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: '首页', path: '/' }, { name: page.title, path: '/technology' }])} />

      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: page.title }]} />

      <section className="mt-6">
        <SectionHeader
          kicker="Tissue Culture"
          title={page.title}
          description={page.summary || '植物组织培养快繁技术：品种纯正、供应稳定。'}
        />
        <div className="max-w-prose">
          <MarkdownBody content={page.content} />
        </div>
      </section>

      {/* 组培流程示意 */}
      <section className="mt-14">
        <SectionHeader
          kicker="Production Flow"
          title="组培生产流程"
          description="从母株筛选到出圃分级，四个关键环节层层把关。"
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.step} className="card card-hover relative overflow-hidden p-6">
              <span className="font-display text-4xl font-bold text-forest-mist">{s.step}</span>
              <h3 className="mt-3 text-lg font-semibold text-forest">{s.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{s.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
