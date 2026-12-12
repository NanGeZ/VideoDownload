import type { MetadataRoute } from 'next';
import { getSiteConfig } from '@/lib/settings';
import { absoluteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/** robots.txt：AI 爬虫策略可在后台维护（GEO 管理） */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const config = await getSiteConfig();

  const aiAgents =
    config.aiCrawlerPolicy === 'disallow-ai'
      ? [
          { userAgent: 'GPTBot', disallow: '/' },
          { userAgent: 'ChatGPT-User', disallow: '/' },
          { userAgent: 'PerplexityBot', disallow: '/' },
          { userAgent: 'Google-Extended', disallow: '/' },
        ]
      : [{ userAgent: 'GPTBot', allow: '/' }, { userAgent: 'PerplexityBot', allow: '/' }];

  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/account', '/cart', '/checkout', '/orders', '/notifications'] },
      ...aiAgents,
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
