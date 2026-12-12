'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

function trackEvent(type: 'CONSULT' | 'LIVE_CLICK', payload: { path: string; targetType?: string; targetId?: number }) {
  try {
    fetch('/api/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, path: payload.path, targetType: payload.targetType, targetId: payload.targetId }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // 埋点失败不影响用户操作
  }
}

/** 「联系客服」按钮：上报咨询转化事件并提示扫码 / 致电 */
export function ConsultButton({
  targetId,
  path,
  label = '联系客服',
  className,
}: {
  targetId?: number;
  path: string;
  label?: string;
  className?: string;
}) {
  const [hint, setHint] = useState(false);
  return (
    <span className="inline-block">
      <button
        type="button"
        className={className ?? 'btn-maple'}
        onClick={() => {
          trackEvent('CONSULT', { path, targetType: targetId ? 'product' : undefined, targetId });
          setHint(true);
        }}
      >
        {label}
      </button>
      {hint && (
        <span className="mt-2 block text-xs text-ink-soft">
          已为您接通客服通道，请扫描页面二维码添加微信或拨打电话咨询。
        </span>
      )}
    </span>
  );
}

/** 「进入直播间」按钮：上报直播点击（可附带咨询转化），外链新窗口打开 */
export function LiveClickButton({
  href,
  path,
  targetId,
  trackConsult = false,
  label = '进入直播间',
  className,
}: {
  href: string;
  path: string;
  targetId?: number;
  trackConsult?: boolean;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const external = /^https?:\/\//.test(href);

  const handleClick = () => {
    trackEvent('LIVE_CLICK', { path, targetType: targetId ? 'product' : undefined, targetId });
    if (trackConsult) {
      trackEvent('CONSULT', { path, targetType: targetId ? 'product' : undefined, targetId });
    }
  };

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className ?? 'btn-maple'}
        onClick={handleClick}
      >
        {label}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={className ?? 'btn-maple'}
      onClick={() => {
        handleClick();
        router.push(href || '/live');
      }}
    >
      {label}
    </button>
  );
}
