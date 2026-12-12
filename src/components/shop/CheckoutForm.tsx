'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createOrderAction } from '@/lib/actions/shop';
import type { ActionState } from '@/lib/actions/auth';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-maple w-full sm:w-auto" disabled={pending}>
      {pending ? '提交中…' : '提交订单'}
    </button>
  );
}

/** 收货信息表单（购物车结算 / 立即购买共用），提交后由服务端生成订单 */
export function CheckoutForm({
  mode,
  skuId,
  quantity,
}: {
  mode: 'cart' | 'buynow';
  skuId?: number;
  quantity?: number;
}) {
  const [state, formAction] = useFormState<ActionState, FormData>(createOrderAction, {});

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="source" value="WEB" />
      {mode === 'buynow' && (
        <>
          <input type="hidden" name="skuId" value={skuId} />
          <input type="hidden" name="quantity" value={quantity} />
        </>
      )}

      <div>
        <label htmlFor="contactName" className="text-xs font-medium text-ink-soft">
          收货人 <span className="text-maple">*</span>
        </label>
        <input id="contactName" name="contactName" required maxLength={50} placeholder="请输入收货人姓名" className="input mt-1.5" />
      </div>

      <div>
        <label htmlFor="phone" className="text-xs font-medium text-ink-soft">
          手机号 <span className="text-maple">*</span>
        </label>
        <input
          id="phone"
          name="phone"
          required
          pattern="1[0-9]{10}"
          maxLength={11}
          placeholder="11 位手机号，用于发货联系"
          className="input mt-1.5"
        />
      </div>

      <div>
        <label htmlFor="address" className="text-xs font-medium text-ink-soft">
          收货地址 <span className="text-maple">*</span>
        </label>
        <textarea
          id="address"
          name="address"
          required
          minLength={5}
          maxLength={200}
          rows={3}
          placeholder="省 / 市 / 区 + 详细地址"
          className="input mt-1.5 resize-none"
        />
      </div>

      <div>
        <label htmlFor="remark" className="text-xs font-medium text-ink-soft">
          订单备注（选填）
        </label>
        <textarea
          id="remark"
          name="remark"
          maxLength={500}
          rows={2}
          placeholder="如指定发货时间、包装要求等"
          className="input mt-1.5 resize-none"
        />
      </div>

      {state.error && (
        <p className="rounded-md bg-maple-blush px-4 py-2.5 text-sm text-maple">{state.error}</p>
      )}

      <SubmitButton />
    </form>
  );
}
