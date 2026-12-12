'use client';

import { useEffect, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { addCommentAction } from '@/lib/actions/comments';
import type { ActionState } from '@/lib/actions/auth';

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary btn-sm" disabled={pending}>
      {pending ? '发布中…' : label}
    </button>
  );
}

/** 评论 / 回复表单（帖子、文章、商品通用） */
export function CommentForm({
  targetType,
  targetId,
  parentId,
  path,
  placeholder = '写下你的评论…',
  label = '发表评论',
  compact = false,
}: {
  targetType: 'post' | 'article' | 'product';
  targetId: number;
  parentId?: number;
  path: string;
  placeholder?: string;
  label?: string;
  compact?: boolean;
}) {
  const [state, formAction] = useFormState<ActionState, FormData>(addCommentAction, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="w-full">
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <input type="hidden" name="path" value={path} />
      <textarea
        name="content"
        required
        minLength={2}
        maxLength={2000}
        placeholder={placeholder}
        className={`input resize-none ${compact ? 'h-20' : 'h-28'}`}
      />
      <div className="mt-2 flex items-center justify-between">
        <p className={`text-xs ${state.error ? 'text-maple' : 'text-forest-moss'}`}>
          {state.error || state.success || ''}
        </p>
        <SubmitButton label={label} />
      </div>
    </form>
  );
}
