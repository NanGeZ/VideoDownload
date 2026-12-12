'use client';

import { useState } from 'react';

/** 全站悬浮抖音直播入口（显眼但不打扰阅读，点击统计记入转化分析） */
export function LiveEntry({
  liveStatus,
  liveUrl,
  title,
}: {
  liveStatus: string;
  liveUrl: string;
  title: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  const isLive = liveStatus === 'LIVE';
  const href = liveUrl || '/live';

  return (
    <div className="fixed bottom-6 right-5 z-30 flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={() => setHidden(true)}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-ink/20 text-xs text-white hover:bg-ink/40"
        aria-label="收起直播入口"
      >
        ×
      </button>
      <a
        href={href}
        target={href.startsWith('http') ? '_blank' : undefined}
        rel="noopener noreferrer"
        onClick={() => {
          fetch('/api/event', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: 'LIVE_CLICK', path: '/live-entry' }),
            keepalive: true,
          }).catch(() => {});
        }}
        className="group flex items-center gap-2.5 rounded-full border border-maple/30 bg-cream-paper px-4 py-2.5 shadow-lift transition-transform hover:-translate-y-0.5"
      >
        <span className="relative flex h-2.5 w-2.5">
          {isLive && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-maple opacity-60" />}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${isLive ? 'bg-maple' : 'bg-ink-faint'}`} />
        </span>
        <span className="flex flex-col items-start leading-tight">
          <span className="text-sm font-medium text-forest">{isLive ? '正在直播' : '抖音直播间'}</span>
          <span className="max-w-32 truncate text-[11px] text-ink-soft">{title}</span>
        </span>
      </a>
    </div>
  );
}
