'use client';

import Link from 'next/link';
import { useFormState, useFormStatus } from 'react-dom';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';
import { SkuEditor, type SkuInitialItem } from '@/components/admin/SkuEditor';
import { saveProductAction } from '@/lib/actions/admin-shop';
import type { ActionState } from '@/lib/actions/auth';

export interface ProductFormData {
  id: number;
  name: string;
  slug: string;
  subtitle: string;
  categoryId: number | null;
  speciesId: number | null;
  description: string;
  coverUrl: string;
  videoUrl: string;
  shippingNote: string;
  afterSaleNote: string;
  plantingAdvice: string;
  skuLabel: string;
  status: string;
  isRecommended: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonical: string;
  robots: string;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? '保存中…' : '保存商品'}
    </button>
  );
}

/** 商品新建 / 编辑表单（含 SKU 与详情图） */
export function ProductForm({
  categories,
  speciesList,
  product,
  skus = [],
  images = [],
}: {
  categories: Array<{ id: number; name: string }>;
  speciesList: Array<{ id: number; nameZh: string }>;
  product?: ProductFormData;
  skus?: SkuInitialItem[];
  images?: string[];
}) {
  const [state, formAction] = useFormState<ActionState, FormData>(saveProductAction, {});

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <p className="rounded-md border border-maple/30 bg-maple-blush px-4 py-2.5 text-sm text-maple">{state.error}</p>
      )}

      {product && <input type="hidden" name="id" value={product.id} />}

      <Panel>
        <h2 className="mb-4 text-base font-semibold text-forest">基础信息</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="商品名称" required>
            <input name="name" defaultValue={product?.name} required className="input" placeholder="如：红舞姬 日本枫树组培苗" />
          </Field>
          <Field label="slug（URL 标识）" required hint="全站唯一，如 acer-palmatum-atropurpureum">
            <input name="slug" defaultValue={product?.slug} required className="input" placeholder="product-slug" />
          </Field>
          <Field label="副标题">
            <input name="subtitle" defaultValue={product?.subtitle} className="input" placeholder="一句话卖点" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="商品分类">
              <select name="categoryId" defaultValue={product?.categoryId ?? ''} className="input">
                <option value="">未分类</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="关联品种">
              <select name="speciesId" defaultValue={product?.speciesId ?? ''} className="input">
                <option value="">不关联</option>
                {speciesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameZh}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="商品描述" hint="支持 Markdown">
            <textarea
              name="description"
              defaultValue={product?.description}
              className="input h-72 resize-y"
              placeholder="品种特点、规格说明、养护要点…"
            />
          </Field>
          <div className="space-y-4">
            <Field label="封面图">
              <ImageUpload name="coverUrl" initialUrls={product?.coverUrl ? [product.coverUrl] : []} label="上传封面" />
            </Field>
            <Field label="详情图" hint="多图，按顺序展示">
              <ImageUpload name="images" multiple initialUrls={images} label="上传详情图" />
            </Field>
            <Field label="视频链接" hint="可选，详情页展示">
              <input name="videoUrl" defaultValue={product?.videoUrl} className="input" placeholder="https://…" />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-1 text-base font-semibold text-forest">规格 SKU</h2>
        <p className="mb-4 text-xs text-ink-faint">同一商品可设多个规格（如 小苗 / 中苗 / 大苗），最低售价自动同步到列表价</p>
        <SkuEditor initialData={skus} />
      </Panel>

      <Panel>
        <h2 className="mb-4 text-base font-semibold text-forest">物流 / 售后 / 种植建议</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="物流说明">
            <textarea name="shippingNote" defaultValue={product?.shippingNote} className="input h-28 resize-y" placeholder="发货时效、包装方式、运费说明…" />
          </Field>
          <Field label="售后说明">
            <textarea name="afterSaleNote" defaultValue={product?.afterSaleNote} className="input h-28 resize-y" placeholder="退换货政策、苗情保障…" />
          </Field>
          <Field label="种植建议">
            <textarea name="plantingAdvice" defaultValue={product?.plantingAdvice} className="input h-28 resize-y" placeholder="光照、浇水、越冬提示…" />
          </Field>
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-4 text-base font-semibold text-forest">展示控制</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="规格标签" hint="默认“规格”">
            <input name="skuLabel" defaultValue={product?.skuLabel || '规格'} className="input" placeholder="规格 / 苗龄 / 尺寸" />
          </Field>
          <Field label="商品状态">
            <select name="status" defaultValue={product?.status || 'DRAFT'} className="input">
              <option value="DRAFT">草稿（DRAFT）</option>
              <option value="ON_SALE">已上架（ON_SALE）</option>
              <option value="OFF_SALE">已下架（OFF_SALE）</option>
            </select>
          </Field>
          <Field label="推荐位" hint="在首页/商城推荐区展示">
            <span className="flex h-[42px] items-center gap-2">
              <input
                type="checkbox"
                name="isRecommended"
                value="true"
                defaultChecked={product?.isRecommended}
                className="h-4 w-4"
              />
              <span className="text-sm text-ink-soft">设为推荐商品</span>
            </span>
          </Field>
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-1 text-base font-semibold text-forest">SEO 设置</h2>
        <p className="mb-4 text-xs text-ink-faint">留空则使用全站默认 SEO 配置</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="SEO 标题">
            <input name="seoTitle" defaultValue={product?.seoTitle} className="input" />
          </Field>
          <Field label="SEO 关键词" hint="逗号分隔">
            <input name="seoKeywords" defaultValue={product?.seoKeywords} className="input" />
          </Field>
          <Field label="SEO 描述">
            <textarea name="seoDescription" defaultValue={product?.seoDescription} className="input h-20 resize-y" />
          </Field>
          <div className="grid gap-4">
            <Field label="canonical 规范链接" hint="可选">
              <input name="canonical" defaultValue={product?.canonical} className="input" placeholder="https://…" />
            </Field>
            <Field label="robots" hint="如 noindex,nofollow，留空允许收录">
              <input name="robots" defaultValue={product?.robots} className="input" />
            </Field>
          </div>
        </div>
      </Panel>

      <div className="flex items-center gap-3">
        <SubmitButton />
        <Link href="/admin/shop/products" className="btn-ghost">
          返回列表
        </Link>
      </div>
    </form>
  );
}
