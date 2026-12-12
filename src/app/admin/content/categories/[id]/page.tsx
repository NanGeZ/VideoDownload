import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { CategoryForm, type CategoryFormValues } from '../CategoryForm';

export const dynamic = 'force-dynamic';

export default async function EditCategoryPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  const category = Number.isFinite(id) ? await db.category.findUnique({ where: { id } }) : null;
  if (!category) redirect('/admin/content/categories');

  const values: CategoryFormValues = {
    id: category.id,
    type: category.type,
    name: category.name,
    slug: category.slug,
    description: category.description ?? '',
    coverUrl: category.coverUrl ?? '',
    sortOrder: category.sortOrder,
    status: category.status,
  };

  return (
    <div>
      <AdminHeader title="编辑分类" description={`正在编辑：${category.name}`} />
      <CategoryForm category={values} />
    </div>
  );
}
