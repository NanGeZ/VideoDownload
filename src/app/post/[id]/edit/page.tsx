import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { PostEditor } from '@/app/post/PostEditor';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }) {
  return buildMetadata({
    title: '编辑帖子 - 交流社区 - 枫友圈',
    description: '编辑枫友圈交流社区的帖子内容。',
    path: `/post/${params.id}/edit`,
    noIndex: true,
  });
}

export default async function EditPostPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const post = await db.post.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: 'asc' } } },
  });
  if (!post || post.status === 'DELETED') notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/login?redirect=${encodeURIComponent(`/post/${id}/edit`)}`);
  if (post.userId !== user.id) redirect(`/post/${id}`);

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
            <Link href={`/post/${post.id}`} className="hover:text-forest">{post.title}</Link>
          </li>
          <li aria-hidden className="flex items-center gap-1.5">
            <span>/</span>
            <span className="text-ink-soft">编辑</span>
          </li>
        </ol>
      </nav>

      <div className="section-kicker mb-3">
        <span className="label-en">Edit</span>
      </div>
      <h1 className="text-3xl font-bold leading-tight">编辑帖子</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
        修改标题、正文或图片后保存。保存为草稿会暂时从社区列表中隐藏。
      </p>

      <div className="mt-8 max-w-4xl">
        <PostEditor
          mode="edit"
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          speciesList={speciesList.map((s) => ({ id: s.id, name: s.nameZh }))}
          defaultValues={{
            id: post.id,
            title: post.title,
            content: post.content,
            categoryId: post.categoryId,
            type: post.type,
            speciesId: post.speciesId,
            videoUrl: post.videoUrl,
          }}
          initialImages={post.images.map((i) => i.url)}
          publishLabel="保存并发布"
          draftLabel="保存草稿"
        />
      </div>
    </div>
  );
}
