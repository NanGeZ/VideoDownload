'use client';

import { useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { cn, formatPrice } from '@/lib/utils';
import { addToCartFormAction } from '@/lib/actions/shop';

export interface SkuOption {
  id: number;
  name: string;
  spec: string | null;
  price: number;
  originalPrice: number | null;
  stock: number;
}

/** 商品 SKU 选择器：规格联动价格 / 数量步进 / 加入购物车 / 立即购买 */
export function SkuPicker({
  skus,
  cartEnabled,
  path,
  skuLabel = '规格',
}: {
  skus: SkuOption[];
  cartEnabled: boolean;
  path: string;
  skuLabel?: string;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number>(skus[0]?.id ?? 0);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [state, formAction] = useFormState(addToCartFormAction, {});

  const selected = skus.find((s) => s.id === selectedId) ?? skus[0];
  const outOfStock = !selected || selected.stock <= 0;

  const toLogin = () => router.push(`/login?redirect=${encodeURIComponent(path)}`);

  const changeQty = (next: number) => {
    setQuantity(Math.max(1, Math.min(99, next)));
  };

  return (
    <div>
      {/* 价格区（随规格联动） */}
      <div className="flex flex-wrap items-baseline gap-2.5">
        <span className="text-3xl font-semibold text-maple">
          {selected ? formatPrice(selected.price) : '咨询客服'}
        </span>
        {selected?.originalPrice != null && selected.originalPrice > selected.price && (
          <span className="text-sm text-ink-faint line-through">{formatPrice(selected.originalPrice)}</span>
        )}
        <span className="text-xs text-ink-faint">单株价格 · 苗木为活体商品</span>
      </div>

      {/* 规格按钮组 */}
      <div className="mt-6">
        <p className="text-xs font-medium text-ink-soft">{skuLabel}</p>
        <div className="mt-2.5 flex flex-wrap gap-2.5">
          {skus.map((sku) => {
            const active = sku.id === selectedId;
            return (
              <button
                key={sku.id}
                type="button"
                onClick={() => {
                  setSelectedId(sku.id);
                  setQuantity(1);
                  setMessage('');
                }}
                className={cn(
                  'min-w-[7.5rem] rounded-md border px-3.5 py-2 text-left transition-colors',
                  active
                    ? 'border-maple bg-maple-blush/60'
                    : 'border-warm-line bg-cream-paper hover:border-forest/40',
                  sku.stock <= 0 && 'opacity-50',
                )}
                aria-pressed={active}
              >
                <span className="block text-sm font-medium text-forest">{sku.name}</span>
                {sku.spec && <span className="mt-0.5 block text-xs text-ink-faint">{sku.spec}</span>}
                <span className="mt-1 block text-xs text-ink-soft">
                  {formatPrice(sku.price)}
                  <span className="ml-1.5 text-ink-faint">
                    {sku.stock <= 0 ? '缺货' : sku.stock <= 10 ? `仅剩 ${sku.stock} 件` : `库存 ${sku.stock}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 数量步进 */}
      <div className="mt-5 flex items-center gap-4">
        <p className="text-xs font-medium text-ink-soft">数量</p>
        <div className="flex items-center rounded-full border border-warm-line">
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center text-ink-soft hover:text-forest"
            onClick={() => changeQty(quantity - 1)}
            disabled={quantity <= 1}
            aria-label="减少数量"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            max={99}
            value={quantity}
            onChange={(e) => changeQty(Number(e.target.value) || 1)}
            className="h-9 w-12 border-x border-warm-line bg-transparent text-center text-sm text-ink focus:outline-none"
            aria-label="购买数量"
          />
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center text-ink-soft hover:text-forest"
            onClick={() => changeQty(quantity + 1)}
            disabled={quantity >= 99}
            aria-label="增加数量"
          >
            +
          </button>
        </div>
        {selected && (
          <p className={cn('text-xs', outOfStock ? 'text-maple' : 'text-ink-faint')}>
            {outOfStock ? '该规格暂时缺货，可联系客服登记' : `库存 ${selected.stock} 件，48 小时内发货`}
          </p>
        )}
      </div>

      {/* 操作按钮（表单提交：无 JavaScript 环境也可加购/下单） */}
      <form
        action={formAction}
        onSubmit={(e) => {
          if (!cartEnabled) {
            e.preventDefault();
            toLogin();
          }
        }}
        className="mt-6"
      >
        <input type="hidden" name="skuId" value={selected?.id ?? 0} />
        <input type="hidden" name="quantity" value={quantity} />
        <input type="hidden" name="path" value={path} />
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            name="intent"
            value="cart"
            className="btn-ghost"
            disabled={outOfStock || !skus.length}
          >
            加入购物车
          </button>
          <button
            type="submit"
            name="intent"
            value="buy"
            className="btn-maple"
            disabled={outOfStock || !skus.length}
          >
            立即购买
          </button>
        </div>
      </form>
      {(state.error || state.success || message) && (
        <p className={`mt-3 text-xs ${state.error ? 'text-maple' : 'text-forest-moss'}`}>
          {state.error || state.success || message}
        </p>
      )}
    </div>
  );
}
