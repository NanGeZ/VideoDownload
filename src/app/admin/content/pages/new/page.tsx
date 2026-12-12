import { AdminHeader } from '@/components/admin/ui';
import { PageForm } from '../PageForm';

export const dynamic = 'force-dynamic';

export default async function NewPagePage() {
  return (
    <div>
      <AdminHeader title="新建页面" description="创建独立内容页面" />
      <PageForm />
    </div>
  );
}
