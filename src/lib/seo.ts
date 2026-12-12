import type { Metadata } from 'next';
import { absoluteUrl } from './utils';

export interface SeoFields {
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string | null;
  canonical?: string | null;
  robots?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
}

const DEFAULT_DESCRIPTION =
  '枫友圈 —— 亿园生态农业有限公司旗下专业植物社区：日本枫树品种百科、种植养护教程、品种鉴定交流与组培枫树苗商城。';

/** 生成页面 Metadata（SEO Title / Description / Canonical / OG / Robots） */
export function buildMetadata(opts: {
  title: string;
  description?: string | null;
  path: string;
  seo?: SeoFields | null;
  ogImage?: string | null;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  noIndex?: boolean;
}): Metadata {
  const title = opts.seo?.seoTitle || opts.title;
  const description = opts.seo?.seoDescription || opts.description || DEFAULT_DESCRIPTION;
  const canonical = opts.seo?.canonical || absoluteUrl(opts.path);
  const robots = opts.noIndex
    ? { index: false, follow: false }
    : opts.seo?.robots
      ? parseRobots(opts.seo.robots)
      : { index: true, follow: true };

  return {
    title,
    description,
    keywords: opts.seo?.seoKeywords || undefined,
    alternates: { canonical },
    robots,
    openGraph: {
      title: opts.seo?.ogTitle || title,
      description: opts.seo?.ogDescription || description,
      url: canonical,
      siteName: '枫友圈',
      type: opts.type ?? 'website',
      images: opts.ogImage ? [{ url: opts.ogImage }] : undefined,
      publishedTime: opts.publishedTime,
      modifiedTime: opts.modifiedTime,
    },
  };
}

function parseRobots(value: string): { index: boolean; follow: boolean } {
  const v = value.toLowerCase();
  return { index: !v.includes('noindex'), follow: !v.includes('nofollow') };
}

// ===================== Schema.org 结构化数据 =====================

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: '亿园生态农业有限公司',
    alternateName: '枫友圈',
    url: absoluteUrl('/'),
    logo: absoluteUrl('/images/logo-mark.svg'),
    description: '专注日本枫树、组培枫树苗繁育与销售的生态农业企业，运营植物爱好者社区「枫友圈」。',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      availableLanguage: 'Chinese',
    },
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: '枫友圈',
    url: absoluteUrl('/'),
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: absoluteUrl('/search?q={search_term_string}') },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function articleJsonLd(opts: {
  title: string;
  description: string;
  path: string;
  cover?: string | null;
  publishedAt?: Date | string | null;
  updatedAt?: Date | string | null;
  authorName?: string | null;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: opts.title,
    description: opts.description,
    image: opts.cover ? absoluteUrl(opts.cover) : undefined,
    datePublished: opts.publishedAt ? new Date(opts.publishedAt).toISOString() : undefined,
    dateModified: opts.updatedAt ? new Date(opts.updatedAt).toISOString() : undefined,
    author: { '@type': 'Person', name: opts.authorName || '枫友圈编辑部' },
    publisher: { '@type': 'Organization', name: '枫友圈' },
    mainEntityOfPage: absoluteUrl(opts.path),
  };
}

export function productJsonLd(opts: {
  name: string;
  description: string;
  path: string;
  cover?: string | null;
  priceFrom?: number | null;
  inStock?: boolean;
  brand?: string;
}) {
  // 无真实价格/库存时不得伪造 Offer 字段（内容合规要求）
  const offer =
    opts.priceFrom != null
      ? {
          '@type': 'Offer',
          priceCurrency: 'CNY',
          price: opts.priceFrom,
          availability: opts.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/PreOrder',
        }
      : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: opts.name,
    description: opts.description,
    image: opts.cover ? absoluteUrl(opts.cover) : undefined,
    brand: { '@type': 'Brand', name: opts.brand || '亿园生态' },
    offers: offer,
  };
}

export function faqJsonLd(items: Array<{ q: string; a: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function discussionJsonLd(opts: {
  title: string;
  path: string;
  createdAt: Date | string;
  replyCount: number;
  authorName: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'DiscussionForumPosting',
    headline: opts.title,
    url: absoluteUrl(opts.path),
    datePublished: new Date(opts.createdAt).toISOString(),
    author: { '@type': 'Person', name: opts.authorName },
    interactionStatistic: {
      '@type': 'InteractionCounter',
      interactionType: 'https://schema.org/CommentAction',
      userInteractionCount: opts.replyCount,
    },
  };
}

export function JsonLdData(data: object | object[]) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
