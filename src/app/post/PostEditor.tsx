'use client';

import { useFormState, useFormStatus } from 'react-dom';
import type { ActionState } from '@/lib/actions/auth';
import { createPostAction, updatePostAction } from '@/lib/actions/community';
import { ImageUpload } from '@/components/ImageUpload';
import { POST_TYPES } from './constants';

export interface PostEditorOption {
  id: number;
  name: string;
}

function SubmitButtons({ publishLabel, draftLabel }: { publishLabel: string; draftLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" name="submitType" value="publish" className="btn-maple" disabled={pending}>
        {pending ? '提交中…' : publishLabel}
      </button>
      <button type="submit" name="submitType" value="draft" className="btn-ghost" disabled={pending}>
        {draftLabel}
      </button>
    </div>
  );
}

/** 发帖 / 编辑帖子表单（客户端，配合 createPostAction / updatePostAction） */
export function PostEditor({
  mode,
  categories,
  speciesList,
  defaultValues,
  initialImages = [],
  publishLabel = '发布帖子',
  draftLabel = '存为草稿',
}: {
  mode: 'create' | 'edit';
  categories: PostEditorOption[];
  speciesList: PostEditorOption[];
  defaultValues?: {
    id?: number;
    title?: string;
    content?: string;
    categoryId?: number | null;
    type?: string;
    speciesId?: number | null;
    videoUrl?: string | null;
  };
  initialImages?: string[];
  publishLabel?: string;
  draftLabel?: string;
}) {
  const action = mode === 'edit' ? updatePostAction : createPostAction;
  const [state, formAction] = useFormState<ActionState, FormData>(action, {});

  return (
    <form action={formAction} className="card p-6 sm:p-8">
      {defaultValues?.id ? <input type="hidden" name="id" value={defaultValues.id} /> : null}

      <div>
        <label htmlFor="post-title" className="text-sm font-medium text-forest">
          标题 <span className="text-maple">*</span>
        </label>
        <input
          id="post-title"
          name="title"
          type="text"
          required
          minLength={2}
          maxLength={100}
          defaultValue={defaultValues?.title}
          placeholder="用一句话说清你想分享或请教的内容（2-100 字）"
          className="input mt-2"
        />
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-3">
        <div>
          <label htmlFor="post-category" className="text-sm font-medium text-forest">所在板块</label>
          <select
            id="post-category"
            name="categoryId"
            defaultValue={defaultValues?.categoryId ?? ''}
            className="input mt-2"
          >
            <option value="">不选择板块</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="post-type" className="text-sm font-medium text-forest">帖子类型</label>
          <select
            id="post-type"
            name="type"
            defaultValue={defaultValues?.type ?? 'DISCUSSION'}
            className="input mt-2"
          >
            {POST_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="post-species" className="text-sm font-medium text-forest">关联品种（选填）</label>
          <select
            id="post-species"
            name="speciesId"
            defaultValue={defaultValues?.speciesId ?? ''}
            className="input mt-2"
          >
            <option value="">不关联品种</option>
            {speciesList.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6">
        <label htmlFor="post-video" className="text-sm font-medium text-forest">视频链接（选填）</label>
        <input
          id="post-video"
          name="videoUrl"
          type="url"
          defaultValue={defaultValues?.videoUrl ?? ''}
          placeholder="支持哔哩哔哩 / 抖音等平台的视频链接"
          className="input mt-2"
        />
      </div>

      <div className="mt-6">
        <p className="text-sm font-medium text-forest">图片（选填，最多展示 9 张）</p>
        <div className="mt-2">
          <ImageUpload name="images" multiple initialUrls={initialImages} label="上传图片" />
        </div>
      </div>

      <div className="mt-6">
        <label htmlFor="post-content" className="text-sm font-medium text-forest">
          正文 <span className="text-maple">*</span>
        </label>
        <textarea
          id="post-content"
          name="content"
          required
          minLength={10}
          maxLength={20000}
          defaultValue={defaultValues?.content}
          placeholder="支持 Markdown 语法排版。分享你的养护经验、晒树照片背后的故事，或描述你遇到的问题…"
          className="input mt-2 min-h-[300px] resize-y"
        />
        <p className="mt-1.5 text-xs text-ink-faint">支持 Markdown 语法：**加粗**、- 列表、&gt; 引用、``` 代码块 等。</p>
      </div>

      {state.error && <p className="mt-4 text-sm text-maple">{state.error}</p>}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-warm-line pt-6">
        <p className="text-xs text-ink-faint">发布后可在帖子页继续编辑；草稿仅自己可见。</p>
        <SubmitButtons publishLabel={publishLabel} draftLabel={draftLabel} />
      </div>
    </form>
  );
}
