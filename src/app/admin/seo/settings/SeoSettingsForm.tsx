'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { Field, Panel } from '@/components/admin/ui';
import { saveSettingAction } from '@/lib/actions/admin-shop';
import type { ActionState } from '@/lib/actions/auth';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? '保存中…' : '保存 SEO 配置'}
    </button>
  );
}

/** 全站默认 SEO 配置表单（group=seo） */
export function SeoSettingsForm({
  seoTitle,
  seoDescription,
  seoKeywords,
}: {
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
}) {
  const [state, formAction] = useFormState<ActionState, FormData>(saveSettingAction, {});

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="group" value="seo" />

      {state.error && (
        <p className="rounded-md border border-maple/30 bg-maple-blush px-4 py-2.5 text-sm text-maple">{state.error}</p>
      )}
      {state.success && (
        <p className="rounded-md border border-forest/25 bg-forest-mist px-4 py-2.5 text-sm text-forest">{state.success}</p>
      )}

      <Panel>
        <h2 className="mb-1 text-base font-semibold text-forest">全站默认 SEO</h2>
        <p className="mb-4 text-xs text-ink-faint">
          仅作为未单独设置 SEO 页面的兜底；页面级 SEO 在各内容编辑页（品种 / 文章 / 商品 / 页面）单独设置
        </p>
        <div className="grid gap-4">
          <Field label="SEO 标题" hint="建议 30 字以内，含核心关键词">
            <input name="seoTitle" defaultValue={seoTitle} className="input" />
          </Field>
          <Field label="SEO 描述" hint="建议 80-120 字，概括站点定位">
            <textarea name="seoDescription" defaultValue={seoDescription} className="input h-24 resize-y" />
          </Field>
          <Field label="SEO 关键词" hint="英文逗号分隔">
            <input name="seoKeywords" defaultValue={seoKeywords} className="input" />
          </Field>
        </div>
      </Panel>

      <SubmitButton />
    </form>
  );
}
