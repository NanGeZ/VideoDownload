import { AdminHeader } from '@/components/admin/ui';
import { BannerForm } from '../BannerForm';

export const dynamic = 'force-dynamic';

export default async function AdminBannerNewPage() {
  return (
    <div>
      <AdminHeader title="新建 Banner" description="上传图片并选择广告位后保存" />
      <BannerForm />
    </div>
  );
}
