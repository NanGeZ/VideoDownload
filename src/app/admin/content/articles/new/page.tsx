import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { ArticleForm } from '../ArticleForm';

export const dynamic = 'force-dynamic';

export default async function NewArticlePage() {
  const categories = await db.category.findMany({
    where: { type: 'guide' },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true },
  });

  return (
    <div>
      <AdminHeader title="新建文章" description="创建种植养护文章，发布前可保存为草稿" />
      <ArticleForm categories={categories} />
    </div>
  );
}
