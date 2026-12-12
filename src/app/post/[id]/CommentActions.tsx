'use client';

import { useState, useTransition } from 'react';
import { acceptAnswerAction, deleteCommentAction } from '@/lib/actions/comments';
import { CommentForm } from '@/components/interactive/CommentForm';

/** 单条评论操作：回复（内联展开）/ 删除 / 采纳最佳答案 */
export function CommentActions({
  postId,
  commentId,
  path,
  canDelete,
  canAccept,
}: {
  postId: number;
  commentId: number;
  path: string;
  canDelete: boolean;
  canAccept: boolean;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => setReplyOpen((v) => !v)}
          className="text-xs text-ink-faint transition-colors hover:text-maple"
        >
          {replyOpen ? '取消回复' : '回复'}
        </button>
        {canDelete && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm('确定删除这条评论吗？')) return;
              startTransition(async () => {
                const res = await deleteCommentAction(commentId, path);
                setMessage(res.ok ? '评论已删除' : res.error || '删除失败');
              });
            }}
            className="text-xs text-ink-faint transition-colors hover:text-maple"
          >
            删除
          </button>
        )}
        {canAccept && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm('采纳这条回答为最佳答案吗？')) return;
              startTransition(async () => {
                const res = await acceptAnswerAction(postId, commentId, path);
                setMessage(res.ok ? '已采纳为最佳答案' : res.error || '操作失败');
              });
            }}
            className="text-xs text-forest transition-colors hover:text-maple"
          >
            采纳为最佳答案
          </button>
        )}
        {message && <span className="text-xs text-ink-faint">{message}</span>}
      </div>

      {replyOpen && (
        <div className="mt-3 rounded-md border border-warm-line bg-cream-paper/70 p-3">
          <CommentForm
            targetType="post"
            targetId={postId}
            parentId={commentId}
            path={path}
            placeholder="写下你的回复…"
            label="回复"
            compact
          />
        </div>
      )}
    </div>
  );
}
