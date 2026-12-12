import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { CategoryForm } from '../CategoryForm';

export const dynamic = 'force-dynamic';

export default async function AdminShopCategoryEditPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();

  const category = await db.category.findFirst({ where: { id, type: 'shop' } });
  if (!category) notFound();

  return (
    <div>
      <AdminHeader title={`编辑商品分类：${category.name}`} description="分类归属商城（type=shop），不可变更为其他类型" />
      <CategoryForm
        category={{
          id: category.id,
          name: category.name,
          slug: category.slug,
          description: category.description ?? '',
          sortOrder: category.sortOrder,
          status: category.status,
        }}
      />
    </div>
  );
}
