'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deletePostAction } from '@/lib/actions/community';

/** 分享按钮（优先系统分享，降级为复制链接） */
export function ShareButton({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = typeof window !== 'undefined' ? window.location.origin + path : path;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // 用户取消分享则继续尝试复制
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="inline-flex items-center gap-1.5 rounded-full border border-warm-line px-4 py-1.5 text-sm text-ink-soft transition-colors hover:border-forest/40 hover:text-forest"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="M8.6 10.7l6.8-4M8.6 13.3l6.8 4" />
      </svg>
      {copied ? '链接已复制' : '分享'}
    </button>
  );
}

/** 删除帖子按钮（确认后调用 deletePostAction，成功后返回社区） */
export function DeletePostButton({ postId, path }: { postId: number; path: string }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm('确定删除这篇帖子吗？删除后将从社区列表中移除。')) return;
          startTransition(async () => {
            const res = await deletePostAction(postId, path);
            if (res.ok) {
              router.push('/forum');
              router.refresh();
            } else {
              setError(res.error || '删除失败');
            }
          });
        }}
        className="btn-ghost btn-sm border-maple/40 text-maple hover:border-maple hover:bg-maple/5"
      >
        {pending ? '删除中…' : '删除'}
      </button>
      {error && <span className="ml-2 text-xs text-maple">{error}</span>}
    </>
  );
}
