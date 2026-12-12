import Link from 'next/link';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { PostCard } from '@/components/cards';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return buildMetadata({
    title: '品种鉴定专区 - 枫友圈',
    description:
      '不确定手里的枫树是什么品种？上传叶片、枝条与树形照片，枫友圈社区的资深爱好者帮你共同辨认。社区鉴定结果仅供参考。',
    path: '/identify',
  });
}

const NOTICE = [
  {
    title: '拍清楚细节',
    description: '尽量拍摄叶片正反面、叶缘锯齿、枝条与树形的整体照片，光线充足、对焦清晰，有助于准确辨认。',
  },
  {
    title: '说清来源与变化',
    description: '说明苗木来源、季节与叶色变化情况，同一品种春秋叶色差异大，背景信息越全越容易判断。',
  },
  {
    title: '理性看待结果',
    description: '鉴定结论来自社区经验交流，可能存在误差；重要决策请结合专业资料与权威机构意见。',
  },
];

export default async function IdentifyPage() {
  const posts = await db.post.findMany({
    where: { status: 'VISIBLE', type: 'IDENTIFY' },
    orderBy: { createdAt: 'desc' },
    include: { user: true, category: true, images: { take: 1 } },
    take: 12,
  });

  return (
    <div className="container-site py-12">
      {/* 面包屑 */}
      <nav aria-label="面包屑" className="mb-8 text-xs text-ink-faint">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-forest">首页</Link>
          </li>
          <li aria-hidden className="flex items-center gap-1.5">
            <span>/</span>
            <span className="text-ink-soft">品种鉴定</span>
          </li>
        </ol>
      </nav>

      {/* 说明区 */}
      <section className="overflow-hidden rounded-2xl border border-forest/15 bg-forest-mist/40">
        <div className="grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="section-kicker mb-3">
              <span className="label-en">Identify</span>
            </div>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl">品种鉴定专区</h1>
            <p className="mt-4 text-sm leading-[1.9] text-ink-soft">
              不确定手里的枫树是什么品种？上传叶片、枝条与树形照片，社区里的资深爱好者会帮你一起辨认，
              交流品种特征与辨识经验，让每一棵树都有名有姓。
            </p>
            <div className="mt-5 rounded-md border border-gold/40 bg-gold/10 px-4 py-3">
              <p className="text-sm font-medium text-[#8A6D25]">
                社区鉴定结果仅供参考，不构成权威品种结论
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#8A6D25]/80">
                鉴定结论由社区爱好者基于经验给出，可能因照片、季节等因素产生偏差，最终品种认定请以专业资料为准。
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/post/new?type=IDENTIFY" className="btn-maple">发起鉴定</Link>
              <Link href="/forum/identify" className="btn-ghost">进入鉴定板块</Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-warm-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/placeholder-plant.svg" alt="上传叶片照片发起品种鉴定" className="aspect-[4/3] w-full object-cover" />
          </div>
        </div>
      </section>

      {/* 鉴定须知 */}
      <section className="mt-16">
        <SectionHeader
          kicker="How It Works"
          title="鉴定须知"
          description="发起鉴定前先了解这三点，能让辨认结果更可靠。"
        />
        <div className="grid gap-5 sm:grid-cols-3">
          {NOTICE.map((item, i) => (
            <div key={item.title} className="card p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-mist font-display text-sm font-semibold text-forest">
                {i + 1}
              </span>
              <h3 className="mt-4 text-base font-semibold text-forest">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 最新鉴定帖 */}
      <section className="mt-16">
        <SectionHeader
          kicker="Latest Requests"
          title="最新鉴定帖"
          description="看看大家正在鉴定的品种，动手给出你的判断。"
          more="/post/new?type=IDENTIFY"
          moreLabel="发起鉴定"
        />
        {posts.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="暂无鉴定帖"
            description="成为第一个发起品种鉴定的人。"
            action={<Link href="/post/new?type=IDENTIFY" className="btn-maple">发起鉴定</Link>}
          />
        )}
      </section>
    </div>
  );
}
