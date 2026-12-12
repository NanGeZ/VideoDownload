import { db } from '@/lib/db';
import { absoluteUrl, truncate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/** RSS Feed：文章与品种更新（SEO 内容分发） */
export async function GET() {
  const [articles, species] = await Promise.all([
    db.article.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      take: 20,
      include: { category: true },
    }),
    db.species.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    }),
  ]);

  const items = [
    ...articles.map((a) => ({
      title: a.title,
      link: absoluteUrl(`/guide/${a.slug}`),
      description: a.summary || truncate(a.content, 160),
      pubDate: (a.publishedAt || a.createdAt).toUTCString(),
      category: a.category?.name || '种植养护',
    })),
    ...species.map((s) => ({
      title: `${s.nameZh} - 品种百科`,
      link: absoluteUrl(`/wiki/${s.slug}`),
      description: truncate(s.intro || '', 160),
      pubDate: s.updatedAt.toUTCString(),
      category: '枫树百科',
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>枫友圈 - 日本枫树品种百科与种植养护社区</title>
    <link>${absoluteUrl('/')}</link>
    <description>枫友圈内容更新：日本枫树品种百科、种植养护教程与社区精选。</description>
    <language>zh-cn</language>
${items
  .map(
    (item) => `    <item>
      <title><![CDATA[${item.title}]]></title>
      <link>${item.link}</link>
      <guid>${item.link}</guid>
      <description><![CDATA[${item.description}]]></description>
      <pubDate>${item.pubDate}</pubDate>
      <category>${item.category}</category>
    </item>`,
  )
  .join('\n')}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
