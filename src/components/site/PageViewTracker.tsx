'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** 访问统计上报（来源归因 + 页面访问量，供后台仪表盘分析） */
export function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTracked = useRef<string>('');

  useEffect(() => {
    const key = pathname + (searchParams?.toString() ?? '');
    if (lastTracked.current === key) return;
    lastTracked.current = key;

    const source =
      searchParams?.get('utm_source') ||
      searchParams?.get('from') ||
      searchParams?.get('source') ||
      undefined;

    fetch('/api/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'PAGE_VIEW', path: pathname, source, referer: document.referrer || undefined }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname, searchParams]);

  return null;
}
