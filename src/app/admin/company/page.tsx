import Link from 'next/link';
import { db } from '@/lib/db';
import { getSiteConfig } from '@/lib/settings';
import { formatDate } from '@/lib/utils';
import { AdminHeader, DataTable, Panel, StatusBadge, Td } from '@/components/admin/ui';
import { CompanySettingsForm } from './CompanySettingsForm';

export const dynamic = 'force-dynamic';

/** 企业管理：企业资料 / 联系方式 / 直播入口 + 企业页面速查 */
export default async function AdminCompanyPage() {
  const config = await getSiteConfig();

  const [pages, speciesCount, articleCount, postCount, productCount] = await Promise.all([
    db.page.findMany({ orderBy: { slug: 'asc' } }),
    db.species.count(),
    db.article.count(),
    db.post.count({ where: { status: 'VISIBLE' } }),
    db.product.count(),
  ]);

  // 上线前必填项检查（真实配置状态，非虚构数据）
  const missing: string[] = [];
  if (!config.phone) missing.push('客服电话');
  if (!config.email) missing.push('客服邮箱');
  if (!config.icp) missing.push('ICP 备案号');
  if (!config.douyinLiveUrl) missing.push('直播间地址');
  if (!config.wechatQr) missing.push('客服微信二维码');

  return (
    <div>
      <AdminHeader
        title="企业管理"
        description="企业资料、联系方式与抖音直播入口；企业介绍长文在「内容管理 → 页面管理」维护"
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['品种百科', speciesCount],
          ['养护文章', articleCount],
          ['社区帖子', postCount],
          ['在售商品', productCount],
        ].map(([label, value]) => (
          <Panel key={label as string} className="flex items-baseline justify-between">
            <span className="text-sm text-ink-soft">{label}</span>
            <span className="text-2xl font-semibold text-forest">{value as number}</span>
          </Panel>
        ))}
      </div>

      <Panel className="mb-6">
        <h2 className="text-base font-semibold text-forest">上线前待完善配置</h2>
        {missing.length > 0 ? (
          <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
            {missing.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="badge-warn">待完善</span>
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-forest-moss">✓ 企业关键配置已齐全</p>
        )}
        <p className="mt-3 text-xs text-ink-faint">
          提示：种子中的企业介绍为示例文案，正式上线前请在「页面管理」中替换为贵司真实信息。
        </p>
      </Panel>

      <div className="mb-6">
        <h2 className="mb-3 text-base font-semibold text-forest">企业页面速查</h2>
        <DataTable head={['页面', '路径', '状态', '更新时间', '操作']}>
          {pages.map((page) => (
            <tr key={page.id}>
              <Td>{page.title}</Td>
              <Td className="text-ink-soft">/{page.slug}</Td>
              <Td><StatusBadge status={page.status} /></Td>
              <Td className="text-ink-soft">{formatDate(page.updatedAt, true)}</Td>
              <Td>
                <Link href={`/admin/content/pages/${page.id}`} className="text-maple hover:underline">
                  编辑内容
                </Link>
              </Td>
            </tr>
          ))}
        </DataTable>
      </div>

      <CompanySettingsForm
        data={{
          company: config.company,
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
