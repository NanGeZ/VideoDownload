'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { savePageAction } from '@/lib/actions/admin';
import type { ActionState } from '@/lib/actions/auth';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';

export interface PageFormValues {
  id: number;
  slug: string;
  title: string;
  summary: string;
  coverUrl: string;
  content: string;
  template: string;
  status: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonical: string;
  robots: string;
}

const TEMPLATES = [
  { value: 'default', label: '默认模板 default' },
  { value: 'about', label: '关于页模板 about' },
  { value: 'contact', label: '联系页模板 contact' },
];

export function PageForm({ page }: { page?: PageFormValues | null }) {
  const [state, formAction] = useFormState(savePageAction, {} as ActionState);

  return (
    <form action={formAction}>
      {state.error && (
        <p className="mb-4 rounded-md border border-maple/40 bg-maple-blush px-4 py-2.5 text-sm text-maple">
          {state.error}
        </p>
      )}

      {page && <input type="hidden" name="id" value={page.id} />}

      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-forest">基本信息</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="页面标题" required>
            <input name="title" defaultValue={page?.title ?? ''} className="input" required />
          </Field>
          <Field label="slug" hint="如 about / contact，留空自动生成">
            <input name="slug" defaultValue={page?.slug ?? ''} className="input" />
          </Field>
          <Field label="模板">
            <select name="template" defaultValue={page?.template ?? 'default'} className="input">
              {TEMPLATES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="状态">
            <select name="status" defaultValue={page?.status ?? 'PUBLISHED'} className="input">
              <option value="PUBLISHED">已发布 PUBLISHED</option>
              <option value="DRAFT">草稿 DRAFT</option>
            </select>
          </Field>
        </div>
        <Field label="摘要">
          <textarea name="summary" defaultValue={page?.summary ?? ''} rows={3} className="input" />
        </Field>
        <Field label="封面图">
          <ImageUpload name="coverUrl" initialUrls={page?.coverUrl ? [page.coverUrl] : []} label="上传封面" />
        </Field>
        <Field label="正文" hint="支持 Markdown 语法">
          <textarea name="content" defaultValue={page?.content ?? ''} className="input h-[420px]" />
        </Field>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">SEO 设置</h2>
        <Field label="SEO 标题">
          <input name="seoTitle" defaultValue={page?.seoTitle ?? ''} className="input" />
        </Field>
        <Field label="SEO 描述">
          <textarea name="seoDescription" defaultValue={page?.seoDescription ?? ''} rows={3} className="input" />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="SEO 关键词" hint="多个关键词用英文逗号分隔">
            <input name="seoKeywords" defaultValue={page?.seoKeywords ?? ''} className="input" />
          </Field>
          <Field label="robots">
            <select name="robots" defaultValue={page?.robots ?? 'index,follow'} className="input">
              <option value="index,follow">index,follow</option>
              <option value="noindex,nofollow">noindex,nofollow</option>
            </select>
          </Field>
        </div>
        <Field label="canonical 规范链接">
          <input name="canonical" defaultValue={page?.canonical ?? ''} className="input" placeholder="https://…" />
        </Field>
      </Panel>

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" className="btn-primary">
          保存页面
        </button>
        <Link href="/admin/content/pages" className="btn-ghost">
          取消
        </Link>
      </div>
    </form>
  );
}
