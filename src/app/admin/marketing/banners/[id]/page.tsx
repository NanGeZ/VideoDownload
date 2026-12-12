import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminHeader } from '@/components/admin/ui';
import { BannerForm } from '../BannerForm';

export const dynamic = 'force-dynamic';

export default async function AdminBannerEditPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();

  const banner = await db.banner.findUnique({ where: { id } });
  if (!banner) notFound();

  return (
    <div>
      <AdminHeader title={`编辑 Banner：${banner.title}`} description="修改后立即对前台生效" />
      <BannerForm
        banner={{
          id: banner.id,
          position: banner.position,
          title: banner.title,
          subtitle: banner.subtitle ?? '',
          imageUrl: banner.imageUrl,
          linkUrl: banner.linkUrl ?? '',
          sortOrder: banner.sortOrder,
          status: banner.status,
        }}
      />
    </div>
  );
}
