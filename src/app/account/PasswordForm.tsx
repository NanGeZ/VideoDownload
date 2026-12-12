'use client';

import { useFormState, useFormStatus } from 'react-dom';
import type { ActionState } from '@/lib/actions/auth';
import { changePasswordAction } from '@/lib/actions/community';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending}>
      {pending ? '提交中…' : '修改密码'}
    </button>
  );
}

export function PasswordForm() {
  const [state, formAction] = useFormState<ActionState, FormData>(changePasswordAction, {});

  return (
    <form action={formAction} className="card p-6 sm:p-8">
      <div className="section-kicker mb-3">
        <span className="label-en">Security</span>
      </div>
      <h2 className="text-xl font-bold text-forest">修改密码</h2>
      <p className="mt-1.5 text-sm text-ink-soft">修改成功后，下次登录请使用新密码。</p>

      <div className="mt-6">
        <label htmlFor="pwd-old" className="text-sm font-medium text-forest">当前密码</label>
        <input
          id="pwd-old"
          name="oldPassword"
          type="password"
          required
          autoComplete="current-password"
          className="input mt-2"
        />
      </div>

      <div className="mt-5">
        <label htmlFor="pwd-new" className="text-sm font-medium text-forest">新密码</label>
        <input
          id="pwd-new"
          name="newPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="至少 8 位"
          className="input mt-2"
        />
      </div>

      <div className="mt-5">
        <label htmlFor="pwd-confirm" className="text-sm font-medium text-forest">确认新密码</label>
        <input
          id="pwd-confirm"
          name="confirm"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="再次输入新密码"
          className="input mt-2"
        />
      </div>

      {state.error && <p className="mt-4 text-sm text-maple">{state.error}</p>}
      {state.success && <p className="mt-4 text-sm text-forest-moss">{state.success}</p>}

      <div className="mt-6 border-t border-warm-line pt-6">
        <SubmitButton />
      </div>
    </form>
  );
}
