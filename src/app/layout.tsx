import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { getSiteConfig } from '@/lib/settings';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { LiveEntry } from '@/components/site/LiveEntry';
import { PageViewTracker } from '@/components/site/PageViewTracker';
import { JsonLd } from '@/components/JsonLd';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
    title: {
      default: config.seoTitle,
      template: `%s · ${config.siteName}`,
    },
    description: config.seoDescription,
    keywords: config.seoKeywords,
    openGraph: {
      siteName: config.siteName,
      locale: 'zh_CN',
      type: 'website',
    },
    verification: {
      ...(config.verifyBaidu ? { google: undefined, other: { 'baidu-site-verification': config.verifyBaidu } } : {}),
      ...(config.verifyGoogle ? { google: config.verifyGoogle } : {}),
      ...(config.verifyBing ? { other: { ...(config.verifyBaidu ? { 'baidu-site-verification': config.verifyBaidu } : {}), 'msvalidate.01': config.verifyBing } } : {}),
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const config = await getSiteConfig();
  const user = await getCurrentUser();
  const cartCount = user
    ? await db.cartItem.count({ where: { userId: user.id } })
    : 0;

  return (
    <html lang="zh-CN">
      <body className="flex min-h-screen flex-col">
        <Header
          user={user ? { id: user.id, nickname: user.nickname, avatarUrl: user.avatarUrl, role: user.role } : null}
          siteName={config.siteName}
          logoUrl={config.logoUrl}
          cartCount={cartCount}
          liveStatus={config.liveStatus}
        />
        <main className="flex-1">{children}</main>
        <Footer config={config} />
        <LiveEntry liveStatus={config.liveStatus} liveUrl={config.douyinLiveUrl} title={config.liveTitle} />
        <Suspense fallback={null}>
          <PageViewTracker />
        </Suspense>
        <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
      </body>
    </html>
  );
}
