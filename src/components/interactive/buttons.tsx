'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  toggleFavoriteAction,
  toggleFollowAction,
  toggleLikeAction,
  submitReportAction,
} from '@/lib/actions/interactions';

type TargetType = 'species' | 'post' | 'article' | 'product' | 'comment';

function useLoginRedirect() {
  const router = useRouter();
  return (path: string) => router.push(`/login?redirect=${encodeURIComponent(path)}`);
}

/** 点赞按钮 */
export function LikeButton({
  targetType,
  targetId,
  initialLiked,
  initialCount = 0,
  path,
  className,
}: {
  targetType: TargetType;
  targetId: number;
  initialLiked: boolean;
  initialCount?: number;
  path: string;
  className?: string;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, startTransition] = useTransition();
  const toLogin = useLoginRedirect();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleLikeAction(targetType, targetId, path);
          if (res.ok) {
            setLiked(res.liked ?? false);
            setCount((c) => c + (res.liked ? 1 : -1));
          } else {
            toLogin(path);
          }
        })
      }
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition-colors',
        liked ? 'border-maple bg-maple-blush text-maple' : 'border-warm-line text-ink-soft hover:border-maple/50 hover:text-maple',
        className,
      )}
      aria-pressed={liked}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <path d="M12 21s-7.5-4.6-10-9.3C.4 8.6 2.2 4.5 6.2 4.5c2.2 0 3.8 1.2 4.8 2.7 1-1.5 2.6-2.7 4.8-2.7 4 0 5.8 4.1 4.2 7.2C19.5 16.4 12 21 12 21z" />
      </svg>
      {count > 0 ? count : '赞'}
    </button>
  );
}

/** 收藏按钮 */
export function FavoriteButton({
  targetType,
  targetId,
  initialFavorited,
  path,
  className,
}: {
  targetType: TargetType;
  targetId: number;
  initialFavorited: boolean;
  path: string;
  className?: string;
}) {
  const [favorited, setFavorited] = useState(initialFavorited);
  const [pending, startTransition] = useTransition();
  const toLogin = useLoginRedirect();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleFavoriteAction(targetType, targetId, path);
          if (res.ok) setFavorited(res.favorited ?? false);
          else toLogin(path);
        })
      }
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition-colors',
        favorited ? 'border-gold bg-gold/15 text-[#8A6D25]' : 'border-warm-line text-ink-soft hover:border-gold/60 hover:text-[#8A6D25]',
        className,
      )}
      aria-pressed={favorited}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill={favorited ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.2L5 21V4a1 1 0 0 1 1-1z" />
      </svg>
      {favorited ? '已收藏' : '收藏'}
    </button>
  );
}

/** 关注用户按钮 */
export function FollowButton({
  userId,
  initialFollowing,
  path,
  className,
}: {
  userId: number;
  initialFollowing: boolean;
  path: string;
  className?: string;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, startTransition] = useTransition();
  const toLogin = useLoginRedirect();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleFollowAction(userId, path);
          if (res.ok) setFollowing(res.following ?? false);
          else toLogin(path);
        })
      }
      className={cn(following ? 'btn-ghost btn-sm' : 'btn-primary btn-sm', className)}
    >
      {following ? '已关注' : '+ 关注'}
    </button>
  );
}

/** 举报按钮（内联展开表单） */
export function ReportButton({
  targetType,
  targetId,
  path,
  className,
}: {
  targetType: string;
  targetId: number;
  path: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  const toLogin = useLoginRedirect();

  return (
    <div className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-maple"
      >
        举报
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-72 rounded-lg border border-warm-line bg-cream-paper p-4 shadow-lift">
          <p className="text-sm font-medium text-forest">举报内容</p>
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="input mt-2">
            <option value="">请选择原因</option>
            <option value="垃圾广告">垃圾广告</option>
            <option value="虚假信息">虚假信息</option>
            <option value="不友善言论">不友善言论</option>
            <option value="侵权">侵权</option>
            <option value="其他">其他</option>
          </select>
          <textarea
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="补充说明（选填）"
            className="input mt-2 h-20 resize-none"
          />
          {message && <p className="mt-2 text-xs text-maple">{message}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn-maple btn-sm"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await submitReportAction(targetType, targetId, reason, detail, path);
                  if (res.ok && res.success) {
                    setMessage(res.success);
                    setReason('');
                    setDetail('');
                  } else if (res.error === '请先登录') {
                    toLogin(path);
                  } else {
                    setMessage(res.error || '提交失败');
                  }
                })
              }
            >
              提交
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
