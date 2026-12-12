import Link from 'next/link';
import { db } from '@/lib/db';
import { getSiteConfig, getSetting } from '@/lib/settings';
import { formatDate } from '@/lib/utils';
import { AdminHeader, DataTable, Panel, Td } from '@/components/admin/ui';
import { IndexingForms } from './IndexingForms';

export const dynamic = 'force-dynamic';

const SITE_FILES = [
  { label: 'sitemap.xml', href: '/sitemap.xml', note: 'XML 站点地图（提交给搜索引擎）' },
  { label: 'robots.txt', href: '/robots.txt', note: '抓取规则与 AI 爬虫策略' },
  { label: 'rss.xml', href: '/rss.xml', note: '内容 RSS 订阅源' },
  { label: 'llms.txt', href: '/llms.txt', note: 'AI / GEO 场景站点说明' },
  { label: 'sitemap（HTML）', href: '/sitemap', note: '用户与爬虫友好的 HTML 站点地图' },
];

export default async function AdminSeoIndexingPage() {
  const [config, hotSearches, speciesAgg, articleAgg, postAgg, productAgg, pageAgg] = await Promise.all([
    getSiteConfig(),
    getSetting('hot_searches', '[]'),
    db.species.aggregate({ _count: { _all: true }, _max: { updatedAt: true } }),
    db.article.aggregate({ _count: { _all: true }, _max: { updatedAt: true } }),
    db.post.aggregate({ _count: { _all: true }, _max: { updatedAt: true } }),
    db.product.aggregate({ _count: { _all: true }, _max: { updatedAt: true } }),
    db.page.aggregate({ _count: { _all: true }, _max: { updatedAt: true } }),
  ]);

  const contents = [
    { name: '品种（Species）', count: speciesAgg._count._all, latest: speciesAgg._max.updatedAt, url: '/wiki' },
    { name: '文章（Article）', count: articleAgg._count._all, latest: articleAgg._max.updatedAt, url: '/guide' },
    { name: '帖子（Post）', count: postAgg._count._all, latest: postAgg._max.updatedAt, url: '/forum' },
    { name: '商品（Product）', count: productAgg._count._all, latest: productAgg._max.updatedAt, url: '/shop' },
    { name: '页面（Page）', count: pageAgg._count._all, latest: pageAgg._max.updatedAt, url: '/about' },
  ];

  return (
    <div>
      <AdminHeader title="搜索与收录" description="搜索引擎验证、AI 爬虫策略、站点收录参考与站点文件" />

      <IndexingForms
        verifyBaidu={config.verifyBaidu}
        verifyGoogle={config.verifyGoogle}
        verifyBing={config.verifyBing}
        aiCrawlerPolicy={config.aiCrawlerPolicy}
        hotSearches={hotSearches}
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-base font-semibold text-forest">站点收录参考</h2>
          <DataTable head={['内容类型', '数量', '最近更新', '前台列表']}>
            {contents.map((c) => (
              <tr key={c.name}>
                <Td className="font-medium text-forest">{c.name}</Td>
                <Td>{c.count}</Td>
                <Td className="whitespace-nowrap text-xs text-ink-soft">
                  {c.latest ? formatDate(c.latest, true) : '—'}
                </Td>
                <Td>
                  <Link href={c.url} target="_blank" className="link-grow text-maple">
                    {c.url} ↗
                  </Link>
                </Td>
              </tr>
            ))}
          </DataTable>
          <p className="mt-3 text-xs text-ink-faint">
            内容持续更新有利于收录；建议保持品种、文章与商品页面的稳定更新节奏。
          </p>
        </div>

        <div>
          <h2 className="mb-3 text-base font-semibold text-forest">站点文件</h2>
          <Panel>
            <ul className="space-y-3">
              {SITE_FILES.map((f) => (
                <li key={f.href} className="flex items-center justify-between gap-3 border-b border-warm-line pb-3 last:border-0 last:pb-0">
                  <div>
                    <Link href={f.href} target="_blank" className="link-grow text-forest">
                      {f.label} ↗
                    </Link>
                    <p className="text-xs text-ink-faint">{f.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <p className="mt-3 rounded-md border border-gold/30 bg-[#F6EEDC] px-4 py-3 text-xs text-[#8A6D25]">
            提示：请在百度搜索资源平台 / Bing Webmaster Tools / Google Search Console 验证站点并提交 sitemap.xml。
          </p>
        </div>
      </div>
    </div>
  );
}
