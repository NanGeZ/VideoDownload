import { AdminHeader } from '@/components/admin/ui';
import { CategoryForm } from '../CategoryForm';

export const dynamic = 'force-dynamic';

export default async function NewCategoryPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const type = Array.isArray(searchParams.type) ? searchParams.type[0] : (searchParams.type ?? 'forum');

  return (
    <div>
      <AdminHeader title="新建分类" description={`创建 ${type} 模块下的分类`} />
      <CategoryForm defaultType={type} />
    </div>
  );
}
