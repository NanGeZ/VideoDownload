'use client';

import { useState, useTransition } from 'react';
import { cancelOrderAction } from '@/lib/actions/shop';

/** 订单取消按钮（二次确认，取消后恢复库存） */
export function CancelOrderButton({ orderId }: { orderId: number }) {
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        className="btn-ghost btn-sm"
        disabled={pending}
        onClick={() => {
          if (!window.confirm('确定取消该订单吗？取消后库存将恢复。')) return;
          startTransition(async () => {
            const res = await cancelOrderAction(orderId);
            if (!res.ok) setMessage(res.error || '取消失败');
          });
        }}
      >
        {pending ? '取消中…' : '取消订单'}
      </button>
      {message && <span className="mt-1 text-xs text-maple">{message}</span>}
    </span>
  );
}
