import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import {
  ActionButton,
  AdminHeader,
  DataTable,
  StatusBadge,
  Td,
} from '@/components/admin/ui';
import { deleteBannerAction } from '@/lib/actions/admin-shop';

export const dynamic = 'force-dynamic';

const POSITION_LABELS: Record<string, string> = {
  HOME_HERO: '首页焦点',
  SHOP_TOP: '商城顶部',
  COMMUNITY_TOP: '社区顶部',
};

export default async function AdminBannersPage() {
  const banners = await db.banner.findMany({
    orderBy: [{ position: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });

  return (
    <div>
      <AdminHeader
        title="首页 Banner"
        description="管理首页焦点、商城顶部、社区顶部的运营 Banner"
        actions={
          <Link href="/admin/marketing/banners/new" className="btn-primary btn-sm">
            + 新建 Banner
          </Link>
        }
      />

      <DataTable head={['预览', '广告位', '标题', '跳转链接', '排序', '状态', '创建时间', '操作']}>
        {banners.map((b) => (
          <tr key={b.id}>
            <Td>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={b.imageUrl}
                alt={b.title}
                className="h-12 w-24 rounded border border-warm-line object-cover"
              />
            </Td>
            <Td>
              <span className="badge-forest">{POSITION_LABELS[b.position] || b.position}</span>
            </Td>
            <Td>
              <p className="font-medium text-forest">{b.title}</p>
              {b.subtitle && <p className="truncate text-xs text-ink-faint">{b.subtitle}</p>}
            </Td>
            <Td className="max-w-[180px]">
              <p className="truncate text-xs text-ink-soft">{b.linkUrl || '—'}</p>
            </Td>
            <Td>{b.sortOrder}</Td>
            <Td>
              <StatusBadge status={b.status} />
            </Td>
            <Td className="whitespace-nowrap text-xs text-ink-soft">{formatDate(b.createdAt)}</Td>
            <Td>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link href={`/admin/marketing/banners/${b.id}`} className="btn-ghost btn-sm">
                  编辑
                </Link>
                <ActionButton
                  action={deleteBannerAction.bind(null, b.id)}
                  confirm={`确认删除 Banner「${b.title}」？`}
                  className="text-maple"
                >
                  删除
                </ActionButton>
              </div>
            </Td>
          </tr>
        ))}
        {banners.length === 0 && (
          <tr>
            <td colSpan={8} className="px-4 py-6 text-center text-ink-faint">
              暂无 Banner，点击右上角「新建 Banner」创建
            </td>
          </tr>
        )}
      </DataTable>
    </div>
  );
}
