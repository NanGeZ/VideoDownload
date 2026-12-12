import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { ArticleForm, type ArticleFormValues } from '../ArticleForm';

export const dynamic = 'force-dynamic';

export default async function EditArticlePage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  const article = Number.isFinite(id) ? await db.article.findUnique({ where: { id } }) : null;
  if (!article) redirect('/admin/content/articles');

  const categories = await db.category.findMany({
    where: { type: 'guide' },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true },
  });

  const values: ArticleFormValues = {
    id: article.id,
    title: article.title,
    slug: article.slug,
    categoryId: article.categoryId,
    summary: article.summary ?? '',
    coverUrl: article.coverUrl ?? '',
    content: article.content,
    contentType: article.contentType,
    status: article.status,
    isFeatured: article.isFeatured,
    readingMinutes: article.readingMinutes,
    seoTitle: article.seoTitle ?? '',
    seoDescription: article.seoDescription ?? '',
    seoKeywords: article.seoKeywords ?? '',
    canonical: article.canonical ?? '',
    robots: article.robots ?? '',
  };

  return (
    <div>
      <AdminHeader title="编辑文章" description={`正在编辑：${article.title}`} />
      <ArticleForm article={values} categories={categories} />
    </div>
  );
}
