import Link from 'next/link';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { PostEditor } from '@/app/post/PostEditor';
import { POST_TYPE_VALUES } from '@/app/post/constants';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return buildMetadata({
    title: '发布新帖 - 交流社区 - 枫友圈',
    description: '在枫友圈交流社区发布新帖：晒树、养护问答、品种鉴定、成长日记与买卖交流。',
    path: '/post/new',
    noIndex: true,
  });
}

export default async function NewPostPage({
  searchParams,
}: {
  searchParams: { type?: string; categoryId?: string };
}) {
  const query = new URLSearchParams();
  if (searchParams.type) query.set('type', searchParams.type);
  if (searchParams.categoryId) query.set('categoryId', searchParams.categoryId);
  const currentPath = `/post/new${query.toString() ? `?${query.toString()}` : ''}`;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?redirect=${encodeURIComponent(currentPath)}`);

  const [categories, speciesList] = await Promise.all([
    db.category.findMany({
      where: { type: 'forum', status: 'ACTIVE' },
      orderBy: { sortOrder: 'asc' },
    }),
    db.species.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { nameZh: 'asc' }],
      select: { id: true, nameZh: true },
    }),
  ]);

  const presetType =
    searchParams.type && POST_TYPE_VALUES.includes(searchParams.type)
      ? searchParams.type
      : 'DISCUSSION';
  const presetCategoryId = Number(searchParams.categoryId) || null;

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
            <Link href="/forum" className="hover:text-forest">交流社区</Link>
          </li>
          <li aria-hidden className="flex items-center gap-1.5">
            <span>/</span>
            <span className="text-ink-soft">发布新帖</span>
          </li>
        </ol>
      </nav>

      <div className="section-kicker mb-3">
        <span className="label-en">Publish</span>
      </div>
      <h1 className="text-3xl font-bold leading-tight">发布新帖</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
        分享你的枫树故事、养护经验，或向社区发起提问与品种鉴定。正文支持 Markdown 排版。
      </p>

      <div className="mt-8 max-w-4xl">
        <PostEditor
          mode="create"
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          speciesList={speciesList.map((s) => ({ id: s.id, name: s.nameZh }))}
          defaultValues={{ type: presetType, categoryId: presetCategoryId }}
          publishLabel="发布帖子"
          draftLabel="存为草稿"
        />
      </div>
    </div>
  );
}
