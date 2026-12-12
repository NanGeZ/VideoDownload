import { getSiteConfig } from '@/lib/settings';
import { AdminHeader } from '@/components/admin/ui';
import { SeoSettingsForm } from './SeoSettingsForm';

export const dynamic = 'force-dynamic';

export default async function AdminSeoSettingsPage() {
  const config = await getSiteConfig();

  return (
    <div>
      <AdminHeader title="SEO 默认配置" description="设置全站默认的标题、描述与关键词" />
      <SeoSettingsForm
        seoTitle={config.seoTitle}
        seoDescription={config.seoDescription}
        seoKeywords={config.seoKeywords}
      />
    </div>
  );
}
