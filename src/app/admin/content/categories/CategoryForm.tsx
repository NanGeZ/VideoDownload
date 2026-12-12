'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { saveCategoryAction } from '@/lib/actions/admin';
import type { ActionState } from '@/lib/actions/auth';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';

export interface CategoryFormValues {
  id: number;
  type: string;
  name: string;
  slug: string;
  description: string;
  coverUrl: string;
  sortOrder: number;
  status: string;
}

const TYPES = [
  { value: 'wiki', label: '百科 wiki' },
  { value: 'forum', label: '社区 forum' },
  { value: 'guide', label: '教程 guide' },
  { value: 'shop', label: '商品 shop' },
  { value: 'article', label: '文章 article' },
];

export function CategoryForm({
  category,
  defaultType = 'forum',
}: {
  category?: CategoryFormValues | null;
  defaultType?: string;
}) {
  const [state, formAction] = useFormState(saveCategoryAction, {} as ActionState);
  const backHref = `/admin/content/categories?type=${category?.type ?? defaultType}`;

  return (
    <form action={formAction}>
      {state.error && (
        <p className="mb-4 rounded-md border border-maple/40 bg-maple-blush px-4 py-2.5 text-sm text-maple">
          {state.error}
        </p>
      )}

      {category && <input type="hidden" name="id" value={category.id} />}

      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-forest">分类信息</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="归属模块" required>
            <select name="type" defaultValue={category?.type ?? defaultType} className="input">
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="名称" required>
            <input name="name" defaultValue={category?.name ?? ''} className="input" required />
          </Field>
          <Field label="slug" hint="留空将根据名称自动生成">
            <input name="slug" defaultValue={category?.slug ?? ''} className="input" />
          </Field>
          <Field label="排序" hint="数字越大越靠前">
            <input type="number" name="sortOrder" defaultValue={category?.sortOrder ?? 0} className="input" />
          </Field>
          <Field label="状态">
            <select name="status" defaultValue={category?.status ?? 'ACTIVE'} className="input">
              <option value="ACTIVE">启用 ACTIVE</option>
              <option value="HIDDEN">隐藏 HIDDEN</option>
            </select>
          </Field>
        </div>
        <Field label="描述">
          <textarea name="description" defaultValue={category?.description ?? ''} rows={3} className="input" />
        </Field>
        <Field label="封面图">
          <ImageUpload name="coverUrl" initialUrls={category?.coverUrl ? [category.coverUrl] : []} label="上传封面" />
        </Field>
      </Panel>

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" className="btn-primary">
          保存分类
        </button>
        <Link href={backHref} className="btn-ghost">
          取消
        </Link>
      </div>
    </form>
  );
}
