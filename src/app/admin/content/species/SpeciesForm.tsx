'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { saveSpeciesAction } from '@/lib/actions/admin';
import type { ActionState } from '@/lib/actions/auth';
import { Field, Panel } from '@/components/admin/ui';
import { ImageUpload } from '@/components/ImageUpload';

export interface SpeciesFormValues {
  id: number;
  slug: string;
  nameZh: string;
  nameEn: string;
  alias: string;
  scientificName: string;
  family: string;
  genus: string;
  origin: string;
  intro: string;
  leafTrait: string;
  springColor: string;
  summerColor: string;
  autumnColor: string;
  branchTrait: string;
  growthHabit: string;
  plantShape: string;
  suitableEnv: string;
  hardiness: string;
  lightNeed: string;
  growthRate: string;
  careDifficulty: string;
  propagation: string;
  tissueCulture: string;
  faq: string;
  verificationStatus: string;
  sourceNote: string;
  coverUrl: string;
  imageUrls: string[];
  isRecommended: boolean;
  sortOrder: number;
  status: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonical: string;
  robots: string;
}

export function SpeciesForm({ species }: { species?: SpeciesFormValues | null }) {
  const [state, formAction] = useFormState(saveSpeciesAction, {} as ActionState);

  return (
    <form action={formAction}>
      {state.error && (
        <p className="mb-4 rounded-md border border-maple/40 bg-maple-blush px-4 py-2.5 text-sm text-maple">
          {state.error}
        </p>
      )}

      {species && <input type="hidden" name="id" value={species.id} />}

      <Panel className="space-y-4">
        <h2 className="text-base font-semibold text-forest">基础信息</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="中文名" required>
            <input name="nameZh" defaultValue={species?.nameZh ?? ''} className="input" required />
          </Field>
          <Field label="英文名">
            <input name="nameEn" defaultValue={species?.nameEn ?? ''} className="input" />
          </Field>
          <Field label="别名" hint="多个别名用顿号分隔">
            <input name="alias" defaultValue={species?.alias ?? ''} className="input" />
          </Field>
          <Field label="slug" hint="留空将根据中文名自动生成">
            <input name="slug" defaultValue={species?.slug ?? ''} className="input" />
          </Field>
          <Field label="学名">
            <input name="scientificName" defaultValue={species?.scientificName ?? ''} className="input" />
          </Field>
          <Field label="科">
            <input name="family" defaultValue={species?.family ?? ''} className="input" />
          </Field>
          <Field label="属">
            <input name="genus" defaultValue={species?.genus ?? ''} className="input" />
          </Field>
          <Field label="原产地">
            <input name="origin" defaultValue={species?.origin ?? ''} className="input" />
          </Field>
        </div>
        <Field label="品种简介">
          <textarea name="intro" defaultValue={species?.intro ?? ''} rows={4} className="input" />
        </Field>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">形态特征</h2>
        <Field label="叶片特征">
          <textarea name="leafTrait" defaultValue={species?.leafTrait ?? ''} rows={3} className="input" />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="春季叶色">
            <textarea name="springColor" defaultValue={species?.springColor ?? ''} rows={2} className="input" />
          </Field>
          <Field label="夏季叶色">
            <textarea name="summerColor" defaultValue={species?.summerColor ?? ''} rows={2} className="input" />
          </Field>
          <Field label="秋季叶色">
            <textarea name="autumnColor" defaultValue={species?.autumnColor ?? ''} rows={2} className="input" />
          </Field>
        </div>
        <Field label="枝干特征">
          <textarea name="branchTrait" defaultValue={species?.branchTrait ?? ''} rows={2} className="input" />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="生长习性">
            <textarea name="growthHabit" defaultValue={species?.growthHabit ?? ''} rows={2} className="input" />
          </Field>
          <Field label="株型">
            <textarea name="plantShape" defaultValue={species?.plantShape ?? ''} rows={2} className="input" />
          </Field>
        </div>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">栽培参数</h2>
        <Field label="适宜环境">
          <textarea name="suitableEnv" defaultValue={species?.suitableEnv ?? ''} rows={2} className="input" />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="耐寒性">
            <input name="hardiness" defaultValue={species?.hardiness ?? ''} className="input" />
          </Field>
          <Field label="光照需求">
            <input name="lightNeed" defaultValue={species?.lightNeed ?? ''} className="input" />
          </Field>
          <Field label="生长速度">
            <input name="growthRate" defaultValue={species?.growthRate ?? ''} className="input" />
          </Field>
          <Field label="养护难度">
            <input name="careDifficulty" defaultValue={species?.careDifficulty ?? ''} className="input" />
          </Field>
        </div>
        <Field label="繁殖方式">
          <textarea name="propagation" defaultValue={species?.propagation ?? ''} rows={2} className="input" />
        </Field>
        <Field label="组培说明">
          <textarea name="tissueCulture" defaultValue={species?.tissueCulture ?? ''} rows={2} className="input" />
        </Field>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">资料可信度</h2>
        <Field label="核实状态">
          <select name="verificationStatus" defaultValue={species?.verificationStatus ?? 'PENDING'} className="input">
            <option value="PENDING">待核实 PENDING</option>
            <option value="VERIFIED">已核实 VERIFIED</option>
            <option value="CORRECTING">纠错中 CORRECTING</option>
          </select>
        </Field>
        <Field label="资料来源说明">
          <textarea name="sourceNote" defaultValue={species?.sourceNote ?? ''} rows={3} className="input" />
        </Field>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">图片</h2>
        <Field label="图片集" hint="可上传多张，第一张作为封面">
          <ImageUpload name="images" multiple initialUrls={species?.imageUrls ?? []} label="上传图片" />
        </Field>
        <Field label="封面图 URL">
          <ImageUpload name="coverUrl" initialUrls={species?.coverUrl ? [species.coverUrl] : []} label="上传封面" />
        </Field>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">常见问题（FAQ）</h2>
        <Field label="FAQ 内容" hint='JSON 数组格式：[{"q":"问题","a":"回答"}]'>
          <textarea name="faq" defaultValue={species?.faq ?? ''} rows={6} className="input font-mono text-xs" />
        </Field>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">展示控制</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="排序" hint="数字越大越靠前">
            <input type="number" name="sortOrder" defaultValue={species?.sortOrder ?? 0} className="input" />
          </Field>
          <Field label="状态">
            <select name="status" defaultValue={species?.status ?? 'PUBLISHED'} className="input">
              <option value="PUBLISHED">已发布 PUBLISHED</option>
              <option value="DRAFT">草稿 DRAFT</option>
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            name="isRecommended"
            defaultChecked={species?.isRecommended ?? false}
            className="h-4 w-4 rounded border-warm-line"
          />
          设为推荐品种
        </label>
      </Panel>

      <Panel className="mt-5 space-y-4">
        <h2 className="text-base font-semibold text-forest">SEO 设置</h2>
        <Field label="SEO 标题">
          <input name="seoTitle" defaultValue={species?.seoTitle ?? ''} className="input" />
        </Field>
        <Field label="SEO 描述">
          <textarea name="seoDescription" defaultValue={species?.seoDescription ?? ''} rows={3} className="input" />
        </Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="SEO 关键词" hint="多个关键词用英文逗号分隔">
            <input name="seoKeywords" defaultValue={species?.seoKeywords ?? ''} className="input" />
          </Field>
          <Field label="robots">
            <select name="robots" defaultValue={species?.robots ?? 'index,follow'} className="input">
              <option value="index,follow">index,follow</option>
              <option value="noindex,nofollow">noindex,nofollow</option>
            </select>
          </Field>
        </div>
        <Field label="canonical 规范链接">
          <input name="canonical" defaultValue={species?.canonical ?? ''} className="input" placeholder="https://…" />
        </Field>
      </Panel>

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" className="btn-primary">
          保存品种
        </button>
        <Link href="/admin/content/species" className="btn-ghost">
          取消
        </Link>
      </div>
    </form>
  );
}
