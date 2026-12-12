import { AdminHeader } from '@/components/admin/ui';
import { CategoryForm } from '../CategoryForm';

export const dynamic = 'force-dynamic';

export default async function AdminShopCategoryNewPage() {
  return (
    <div>
      <AdminHeader title="新建商品分类" description="创建商城商品分类（type=shop）" />
      <CategoryForm />
    </div>
  );
}
