'use client';

import { useState, useTransition } from 'react';
import { removeCartItemAction, updateCartItemAction } from '@/lib/actions/shop';

/** 购物车行内操作：数量修改表单 + 删除按钮 */
export function CartLineActions({ cartItemId, quantity }: { cartItemId: number; quantity: number }) {
  const [qty, setQty] = useState(quantity);
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-1.5">
      <form
        className="flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await updateCartItemAction(cartItemId, qty);
            setMessage(res.error || res.success || '');
          });
        }}
      >
        <input
          type="number"
          min={1}
          max={99}
          value={qty}
          onChange={(e) => setQty(Number(e.target.value) || 1)}
          className="input w-16 px-2 py-1.5 text-center text-sm"
          aria-label="购买数量"
        />
        <button type="submit" className="btn-ghost btn-sm" disabled={pending}>
          {pending ? '保存中…' : '保存'}
        </button>
      </form>
      <button
        type="button"
        className="text-xs text-ink-faint hover:text-maple"
        disabled={pending}
        onClick={() => {
          if (!window.confirm('确定将该商品移出购物车吗？')) return;
          startTransition(async () => {
            const res = await removeCartItemAction(cartItemId);
            setMessage(res.error || '');
          });
        }}
      >
        删除
      </button>
      {message && <p className="text-xs text-forest-moss">{message}</p>}
    </div>
  );
}
