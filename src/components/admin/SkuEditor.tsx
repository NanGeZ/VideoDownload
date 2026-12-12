'use client';

import { useMemo, useState } from 'react';

export interface SkuRow {
  id?: number;
  name: string;
  spec: string;
  price: string;
  originalPrice: string;
  stock: string;
  sortOrder: string;
  status: string;
}

export interface SkuInitialItem {
  id?: number;
  name: string;
  spec?: string | null;
  price: number;
  originalPrice?: number | null;
  stock: number;
  sortOrder: number;
  status: string;
}

function toRow(item: SkuInitialItem): SkuRow {
  return {
    id: item.id,
    name: item.name,
    spec: item.spec ?? '',
    price: item.price === null || item.price === undefined ? '' : String(item.price),
    originalPrice: item.originalPrice === null || item.originalPrice === undefined ? '' : String(item.originalPrice),
    stock: String(item.stock ?? 0),
    sortOrder: String(item.sortOrder ?? 0),
    status: item.status === 'HIDDEN' ? 'HIDDEN' : 'ACTIVE',
  };
}

const emptyRow = (): SkuRow => ({
  name: '',
  spec: '',
  price: '',
  originalPrice: '',
  stock: '0',
  sortOrder: '0',
  status: 'ACTIVE',
});

/** 商品规格（SKU）动态行编辑器：增删行，输出隐藏域 name="skus" 的 JSON 字符串 */
export function SkuEditor({ initialData = [] }: { initialData?: SkuInitialItem[] }) {
  const [rows, setRows] = useState<SkuRow[]>(() =>
    initialData.length > 0 ? initialData.map(toRow) : [emptyRow()],
  );

  const payload = useMemo(
    () =>
      JSON.stringify(
        rows.map((r, i) => ({
          id: r.id ?? undefined,
          name: r.name.trim(),
          spec: r.spec.trim(),
          price: r.price.trim() === '' ? 0 : Number(r.price),
          originalPrice: r.originalPrice.trim() === '' ? null : Number(r.originalPrice),
          stock: r.stock.trim() === '' ? 0 : Number(r.stock),
          sortOrder: r.sortOrder.trim() === '' ? i : Number(r.sortOrder),
          status: r.status === 'HIDDEN' ? 'HIDDEN' : 'ACTIVE',
        })),
      ),
    [rows],
  );

  function update(index: number, patch: Partial<SkuRow>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  return (
    <div>
      <input type="hidden" name="skus" value={payload} />

      <div className="space-y-3">
        {rows.map((row, i) => (
          <div key={i} className="rounded-md border border-warm-line bg-cream/50 p-3.5">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
              <label className="block lg:col-span-1">
                <span className="mb-1 block text-xs text-ink-soft">规格名 *</span>
                <input
                  value={row.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                  placeholder="如：小苗"
                  required
                  className="input px-3 py-2"
                />
              </label>
              <label className="block lg:col-span-1">
                <span className="mb-1 block text-xs text-ink-soft">规格描述</span>
                <input
                  value={row.spec}
                  onChange={(e) => update(i, { spec: e.target.value })}
                  placeholder="苗高 20-30cm"
                  className="input px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-ink-soft">售价（元）*</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.price}
                  onChange={(e) => update(i, { price: e.target.value })}
                  placeholder="0.00"
                  required
                  className="input px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-ink-soft">原价（元）</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.originalPrice}
                  onChange={(e) => update(i, { originalPrice: e.target.value })}
                  placeholder="留空不展示"
                  className="input px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-ink-soft">库存 *</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={row.stock}
                  onChange={(e) => update(i, { stock: e.target.value })}
                  required
                  className="input px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-ink-soft">排序</span>
                <input
                  type="number"
                  step="1"
                  value={row.sortOrder}
                  onChange={(e) => update(i, { sortOrder: e.target.value })}
                  className="input px-3 py-2"
                />
              </label>
              <div className="flex items-end gap-2">
                <label className="block flex-1">
                  <span className="mb-1 block text-xs text-ink-soft">状态</span>
                  <select
                    value={row.status}
                    onChange={(e) => update(i, { status: e.target.value })}
                    className="input px-3 py-2"
                  >
                    <option value="ACTIVE">启用</option>
                    <option value="HIDDEN">隐藏</option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev))}
                  className="btn-ghost btn-sm mb-0.5 text-maple"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={() => setRows((prev) => [...prev, emptyRow()])} className="btn-ghost btn-sm">
          + 添加规格
        </button>
        <p className="text-xs text-ink-faint">共 {rows.length} 个规格；未填写规格名的行将被忽略</p>
      </div>
    </div>
  );
}
