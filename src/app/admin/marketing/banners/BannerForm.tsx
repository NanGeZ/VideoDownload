'use client';

import Link from 'next/link';
import { useFormState, useFormStatus } from 'react-dom';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';
import { saveBannerAction } from '@/lib/actions/admin-shop';
import type { ActionState } from '@/lib/actions/auth';

export interface BannerFormData {
  id: number;
  position: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  sortOrder: number;
  status: string;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? '保存中…' : '保存 Banner'}
    </button>
  );
}

/** Banner 新建 / 编辑表单 */
export function BannerForm({ banner }: { banner?: BannerFormData }) {
  const [state, formAction] = useFormState<ActionState, FormData>(saveBannerAction, {});

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <p className="rounded-md border border-maple/30 bg-maple-blush px-4 py-2.5 text-sm text-maple">{state.error}</p>
      )}

      {banner && <input type="hidden" name="id" value={banner.id} />}

      <Panel>
        <h2 className="mb-4 text-base font-semibold text-forest">Banner 内容</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="广告位">
            <select name="position" defaultValue={banner?.position || 'HOME_HERO'} className="input">
              <option value="HOME_HERO">首页焦点（HOME_HERO）</option>
              <option value="SHOP_TOP">商城顶部（SHOP_TOP）</option>
              <option value="COMMUNITY_TOP">社区顶部（COMMUNITY_TOP）</option>
            </select>
          </Field>
          <Field label="标题" required>
            <input name="title" defaultValue={banner?.title} required className="input" placeholder="Banner 主标题" />
          </Field>
          <Field label="副标题">
            <input name="subtitle" defaultValue={banner?.subtitle} className="input" placeholder="可选，展示辅助文案" />
          </Field>
          <Field label="跳转链接">
            <input name="linkUrl" defaultValue={banner?.linkUrl} className="input" placeholder="/shop 或 https://…" />
          </Field>
          <div className="md:col-span-2">
            <Field label="Banner 图片" required>
              <ImageUpload name="imageUrl" initialUrls={banner?.imageUrl ? [banner.imageUrl] : []} label="上传图片" />
            </Field>
          </div>
          <Field label="排序" hint="数字越小越靠前">
            <input name="sortOrder" type="number" defaultValue={banner?.sortOrder ?? 0} className="input" />
          </Field>
          <Field label="状态">
            <select name="status" defaultValue={banner?.status || 'ACTIVE'} className="input">
              <option value="ACTIVE">展示（ACTIVE）</option>
              <option value="HIDDEN">隐藏（HIDDEN）</option>
            </select>
          </Field>
        </div>
      </Panel>

      <div className="flex items-center gap-3">
        <SubmitButton />
        <Link href="/admin/marketing/banners" className="btn-ghost">
          返回列表
        </Link>
      </div>
    </form>
  );
}
