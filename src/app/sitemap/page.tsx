import Link from 'next/link';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { buildMetadata } from '@/lib/seo';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';
import { MAIN_NAV } from '@/components/site/nav';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata({
    title: '网站地图',
    description: '枫友圈全站栏目、分类与最新内容导航，快速找到品种百科、养护教程、社区与商城入口。',
    path: '/sitemap',
  });
}

const ENTERPRISE_LINKS = [
  { label: '关于我们', href: '/about' },
  { label: '苗圃基地', href: '/nursery' },
  { label: '组培技术', href: '/technology' },
  { label: '联系我们', href: '/contact' },
  { label: '隐私政策', href: '/privacy' },
  { label: '用户协议', href: '/terms' },
  { label: '抖音直播间', href: '/live' },
  { label: '全站搜索', href: '/search' },
];

const FOOTER_LINKS = [
  { label: '隐私政策', href: '/privacy' },
  { label: '用户协议', href: '/terms' },
  { label: '网站地图', href: '/sitemap' },
  { label: 'llms.txt', href: '/llms.txt' },
  { label: '日本枫树百科', href: '/wiki' },
  { label: '枫树养护指南', href: '/guide' },
  { label: '植物商城', href: '/shop' },
  { label: '我的订单', href: '/orders' },
];

export default async function SitemapPage() {
  const [wikiCats, forumCats, guideCats, shopCats, latestArticles, latestSpecies, latestProducts] =
    await Promise.all([
      db.category.findMany({ where: { type: 'wiki', status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' } }),
      db.category.findMany({ where: { type: 'forum', status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' } }),
      db.category.findMany({ where: { type: 'guide', status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' } }),
      db.category.findMany({ where: { type: 'shop', status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' } }),
      db.article.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        take: 10,
      }),
      db.species.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { updatedAt: 'desc' },
        take: 10,
      }),
      db.product.findMany({
        where: { status: 'ON_SALE' },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

  return (
    <div className="container-site py-10">
      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: '网站地图' }]} />

      <SectionHeader
        className="mt-6"
        kicker="Sitemap"
        title="网站地图"
        description="全站栏目、分类与最新内容的完整导航，方便浏览与搜索引擎抓取。"
      />

      <div className="grid gap-10 lg:grid-cols-2">
        {/* 主导航栏目 */}
        <LinkGroup
          title="主栏目"
          links={MAIN_NAV.map((item) => ({ label: item.label, href: item.href }))}
        />

        {/* 企业页面 */}
        <LinkGroup title="企业与帮助" links={ENTERPRISE_LINKS} />

        {/* 分类 */}
        <LinkGroup
          title="品种分类（百科）"
          links={wikiCats.map((c) => ({ label: c.name, href: `/wiki?category=${c.slug}` }))}
        />
        <LinkGroup
          title="社区板块"
          links={forumCats.map((c) => ({ label: c.name, href: `/forum/${c.slug}` }))}
        />
        <LinkGroup
          title="养护分类"
          links={guideCats.map((c) => ({ label: c.name, href: `/guide?category=${c.slug}` }))}
        />
        <LinkGroup
          title="商品分类（商城）"
          links={shopCats.map((c) => ({ label: c.name, href: `/shop?category=${c.slug}` }))}
        />

        {/* 最新内容 */}
        <LinkGroup
          title="最新养护文章"
          links={latestArticles.map((a) => ({ label: a.title, href: `/guide/${a.slug}` }))}
        />
        <LinkGroup
          title="最新品种条目"
          links={latestSpecies.map((s) => ({ label: s.nameZh, href: `/wiki/${s.slug}` }))}
        />
        <LinkGroup
          title="最新上架商品"
          links={latestProducts.map((p) => ({ label: p.name, href: `/product/${p.slug}` }))}
        />

        {/* 页脚链接 */}
        <LinkGroup title="页脚链接" links={FOOTER_LINKS} />
      </div>
    </div>
  );
}

function LinkGroup({ title, links }: { title: string; links: Array<{ label: string; href: string }> }) {
  return (
    <section>
      <h2 className="border-b border-warm-line pb-2.5 text-lg font-semibold text-forest">{title}</h2>
      {links.length > 0 ? (
        <ul className="mt-3.5 grid grid-cols-2 gap-x-6 gap-y-2">
          {links.map((link) => (
            <li key={`${title}-${link.href}-${link.label}`}>
              <Link href={link.href} className="link-grow text-sm text-ink-soft">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3.5 text-sm text-ink-faint">暂无内容</p>
      )}
    </section>
  );
}
