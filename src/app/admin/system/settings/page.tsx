import { getSiteConfig } from '@/lib/settings';
import { AdminHeader } from '@/components/admin/ui';
import { SystemSettingsForm } from './SystemSettingsForm';

export const dynamic = 'force-dynamic';

export default async function AdminSystemSettingsPage() {
  const config = await getSiteConfig();

  return (
    <div>
      <AdminHeader title="站点设置" description="基础信息、联系方式与直播配置（分组保存，保存后立即生效）" />
      <SystemSettingsForm
        data={{
          siteName: config.siteName,
          logoUrl: config.logoUrl,
          company: config.company,
          icp: config.icp,
          police: config.police,
          email: config.email,
          phone: config.phone,
          address: config.address,
          wechatQr: config.wechatQr,
          wechatName: config.wechatName,
          douyinName: config.douyinName,
          douyinUrl: config.douyinUrl,
          douyinLiveUrl: config.douyinLiveUrl,
          liveStatus: config.liveStatus,
          liveTitle: config.liveTitle,
          liveCover: config.liveCover,
        }}
      />
    </div>
  );
}
