'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { saveArticleAction } from '@/lib/actions/admin';
import type { ActionState } from '@/lib/actions/auth';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';

export interface ArticleFormValues {
  id: number;
  title: string;
  slug: string;
  categoryId: number | null;
  summary: string;
  coverUrl: string;
  content: string;
  contentType: string;
  status: string;
  isFeatured: boolean;
  readingMinutes: number;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonical: string;
  robots: string;
}

const CONTENT_TYPES = [
  { value: 'OFFICIAL', label: '官方编辑' },
  { value: 'USER', label: '用户投稿' },
  { value: 'AI_ASSISTED', label: 'AI 辅助 + 人工审核' },
];

const STATUSES = [
  { value: 'DRAFT', label: '草稿 DRAFT' },
  { value: 'PENDING', label: '待审核 PENDING' },
  { value: 'PUBLISHED', label: '已发布 PUBLISHED' },
];

export function ArticleForm({
  article,
  categories,
}: {
  article?: ArticleFormValues | null;
  categories: Array<{ id: number; name: string }>;
}) {
  const [state, formAction] = useFormState(saveArticleAction, {} as ActionState);

  return (
    <form action={formAction}>
      {state.error && (
        <p className="mb-4 rounded-md border border-maple/40 bg-maple-blush px-4 py-2.5 text-sm text-maple">
          {state.error}
        </p>
      )}

      {article && <input type="hidden" name="id" value={article.id} />}

      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-forest">基本信息</h2>
        <Field label="标题" required>
          <input name="title" defaultValue={article?.title ?? ''} className="input" required />
        </Field>
        <Field label="slug" hint="留空将根据标题自动生成">
          <input name="slug" defaultValue={article?.slug ?? ''} className="input" placeholder="如：japanese-maple-care" />
        </Field>
        <Field label="分类">
          <select name="categoryId" defaultValue={article?.categoryId ?? ''} className="input">
            <option value="">未分类</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="摘要">
          <textarea name="summary" defaultValue={article?.summary ?? ''} rows={3} className="input" />
        </Field>
        <Field label="封面图">
          <ImageUpload name="coverUrl" initialUrls={article?.coverUrl ? [article.coverUrl] : []} label="上传封面" />
        </Field>
        <Field label="正文" hint="支持 Markdown 语法">
          <textarea name="content" defaultValue={article?.content ?? ''} className="input h-[480px]" />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="内容来源">
            <select name="contentType" defaultValue={article?.contentType ?? 'OFFICIAL'} className="input">
              {CONTENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="状态">
            <select name="status" defaultValue={article?.status ?? 'DRAFT'} className="input">
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="阅读时长" hint="分钟，留空自动估算">
            <input
              type="number"
              name="readingMinutes"
              min={1}
              defaultValue={article?.readingMinutes || ''}
              className="input"
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            name="isFeatured"
            defaultChecked={article?.isFeatured ?? false}
            className="h-4 w-4 rounded border-warm-line"
          />
          设为精选文章
        </label>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">SEO 设置</h2>
        <Field label="SEO 标题">
          <input name="seoTitle" defaultValue={article?.seoTitle ?? ''} className="input" />
        </Field>
        <Field label="SEO 描述">
          <textarea name="seoDescription" defaultValue={article?.seoDescription ?? ''} rows={3} className="input" />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="SEO 关键词" hint="多个关键词用英文逗号分隔">
            <input name="seoKeywords" defaultValue={article?.seoKeywords ?? ''} className="input" />
          </Field>
          <Field label="robots">
            <select name="robots" defaultValue={article?.robots ?? 'index,follow'} className="input">
              <option value="index,follow">index,follow</option>
              <option value="noindex,nofollow">noindex,nofollow</option>
            </select>
          </Field>
        </div>
        <Field label="canonical 规范链接">
          <input name="canonical" defaultValue={article?.canonical ?? ''} className="input" placeholder="https://…" />
        </Field>
      </Panel>

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" className="btn-primary">
          保存文章
        </button>
        <Link href="/admin/content/articles" className="btn-ghost">
          取消
        </Link>
      </div>
    </form>
  );
}
