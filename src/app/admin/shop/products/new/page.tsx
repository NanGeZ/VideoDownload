import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { ProductForm } from '../ProductForm';

export const dynamic = 'force-dynamic';

export default async function AdminProductNewPage() {
  const [categories, speciesList] = await Promise.all([
    db.category.findMany({
      where: { type: 'shop' },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true },
    }),
    db.species.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, nameZh: true },
    }),
  ]);

  return (
    <div>
      <AdminHeader title="新建商品" description="填写商品信息与规格后保存，可在列表中上架销售" />
      <ProductForm categories={categories} speciesList={speciesList} />
    </div>
  );
}
