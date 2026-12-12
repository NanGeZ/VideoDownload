'use client';

import Link from 'next/link';
import { useFormState, useFormStatus } from 'react-dom';
import { Field, Panel } from '@/components/admin/ui';
import { saveShopCategoryAction } from '@/lib/actions/admin-shop';
import type { ActionState } from '@/lib/actions/auth';

export interface ShopCategoryFormData {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  status: string;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? '保存中…' : '保存分类'}
    </button>
  );
}

/** 商品分类（type='shop'）新建 / 编辑表单 */
export function CategoryForm({ category }: { category?: ShopCategoryFormData }) {
  const [state, formAction] = useFormState<ActionState, FormData>(saveShopCategoryAction, {});

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <p className="rounded-md border border-maple/30 bg-maple-blush px-4 py-2.5 text-sm text-maple">{state.error}</p>
      )}

      {category && <input type="hidden" name="id" value={category.id} />}

      <Panel>
        <h2 className="mb-4 text-base font-semibold text-forest">分类信息</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="分类名称" required>
            <input name="name" defaultValue={category?.name} required className="input" placeholder="如：日本枫树苗" />
          </Field>
          <Field label="slug（URL 标识）" required hint="同类型下唯一">
            <input name="slug" defaultValue={category?.slug} required className="input" placeholder="japanese-maple" />
          </Field>
          <Field label="排序" hint="数字越小越靠前">
            <input name="sortOrder" type="number" defaultValue={category?.sortOrder ?? 0} className="input" />
          </Field>
          <Field label="状态">
            <select name="status" defaultValue={category?.status || 'ACTIVE'} className="input">
              <option value="ACTIVE">显示（ACTIVE）</option>
              <option value="HIDDEN">隐藏（HIDDEN）</option>
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label="描述">
              <textarea
                name="description"
                defaultValue={category?.description}
                className="input h-24 resize-y"
                placeholder="分类简介，可用于列表页展示"
              />
            </Field>
          </div>
        </div>
      </Panel>

      <div className="flex items-center gap-3">
        <SubmitButton />
        <Link href="/admin/shop/categories" className="btn-ghost">
          返回列表
        </Link>
      </div>
    </form>
  );
}
