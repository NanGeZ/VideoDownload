import { cache } from 'react';
import { db } from './db';
import { parseJson } from './utils';

export interface SiteConfig {
  siteName: string;
  logoUrl: string;
  icp: string;
  police: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  douyinName: string;
  douyinUrl: string;
  douyinLiveUrl: string;
  liveStatus: 'OFF' | 'LIVE' | 'REPLAY';
  liveCover: string;
  liveTitle: string;
  wechatQr: string;
  wechatName: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  verifyBaidu: string;
  verifyGoogle: string;
  verifyBing: string;
  aiCrawlerPolicy: string;
}

export const DEFAULT_CONFIG: SiteConfig = {
  siteName: '枫友圈',
  logoUrl: '/images/logo-mark.svg',
  icp: '',
  police: '',
  company: '亿园生态农业有限公司',
  email: '',
  phone: '',
  address: '',
  douyinName: '',
  douyinUrl: '',
  douyinLiveUrl: '',
  liveStatus: 'OFF',
  liveCover: '/images/live-cover.svg',
  liveTitle: '枫友圈抖音直播间',
  wechatQr: '',
  wechatName: '',
  seoTitle: '枫友圈 - 日本枫树品种百科 · 种植养护社区 · 组培枫树苗',
  seoDescription:
    '枫友圈是亿园生态农业有限公司运营的专业植物社区，提供日本枫树品种百科、种植养护教程、品种鉴定交流与组培枫树苗选购。',
  seoKeywords: '日本枫树,枫树品种,组培枫树苗,枫树养护,盆景,园艺社区',
  verifyBaidu: '',
  verifyGoogle: '',
  verifyBing: '',
  aiCrawlerPolicy: 'allow',
};

/** 读取全站配置（React cache 单请求去重） */
export const getSiteConfig = cache(async (): Promise<SiteConfig> => {
  const rows = await db.siteSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value ?? '']));
  const pick = (key: keyof SiteConfig) => map.get(key) || DEFAULT_CONFIG[key];
  return {
    siteName: pick('siteName') as string,
    logoUrl: pick('logoUrl') as string,
    icp: pick('icp') as string,
    police: pick('police') as string,
    company: pick('company') as string,
    email: pick('email') as string,
    phone: pick('phone') as string,
    address: pick('address') as string,
    douyinName: pick('douyinName') as string,
    douyinUrl: pick('douyinUrl') as string,
    douyinLiveUrl: pick('douyinLiveUrl') as string,
    liveStatus: pick('liveStatus') as SiteConfig['liveStatus'],
    liveCover: pick('liveCover') as string,
    liveTitle: pick('liveTitle') as string,
    wechatQr: pick('wechatQr') as string,
    wechatName: pick('wechatName') as string,
    seoTitle: pick('seoTitle') as string,
    seoDescription: pick('seoDescription') as string,
    seoKeywords: pick('seoKeywords') as string,
    verifyBaidu: pick('verifyBaidu') as string,
    verifyGoogle: pick('verifyGoogle') as string,
    verifyBing: pick('verifyBing') as string,
    aiCrawlerPolicy: pick('aiCrawlerPolicy') as string,
  };
});

export const getSetting = cache(async (key: string, fallback = '') => {
  const row = await db.siteSetting.findUnique({ where: { key } });
  return row?.value ?? fallback;
});

export async function setSetting(key: string, value: string, group = 'general') {
  await db.siteSetting.upsert({
    where: { key },
    update: { value, group },
    create: { key, value, group },
  });
}

export const getHomeModules = cache(async () => {
  return db.homeModule.findMany({ orderBy: { sortOrder: 'asc' } });
});

export const getBanners = cache(async (position = 'HOME_HERO') => {
  return db.banner.findMany({
    where: { position, status: 'ACTIVE' },
    orderBy: { sortOrder: 'asc' },
    take: 5,
  });
});

export function moduleConfig<T>(config: string | null | undefined, fallback: T): T {
  return parseJson<T>(config, fallback);
}
