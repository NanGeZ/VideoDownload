'use client';

import Link from 'next/link';
import { useFormState, useFormStatus } from 'react-dom';
import { loginAction, type ActionState } from '@/lib/actions/auth';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary w-full" disabled={pending}>
      {pending ? '登录中…' : '登录'}
    </button>
  );
}

export function LoginForm({ redirect }: { redirect: string }) {
  const [state, formAction] = useFormState<ActionState, FormData>(loginAction, {});
  const registerHref = `/register${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`;

  return (
    <form action={formAction} className="card p-8">
      <h2 className="text-xl font-bold text-forest">欢迎回来</h2>
      <p className="mt-1.5 text-sm text-ink-soft">登录枫友圈，继续你的园艺之旅。</p>

      <input type="hidden" name="redirect" value={redirect} />

      <div className="mt-6">
        <label htmlFor="login-account" className="text-sm font-medium text-forest">手机号或邮箱</label>
        <input
          id="login-account"
          name="account"
          type="text"
          required
          autoComplete="username"
          placeholder="请输入手机号或邮箱"
          className="input mt-2"
        />
      </div>

      <div className="mt-5">
        <label htmlFor="login-password" className="text-sm font-medium text-forest">密码</label>
        <input
          id="login-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="请输入密码"
          className="input mt-2"
        />
      </div>

      {state.error && <p className="mt-4 text-sm text-maple">{state.error}</p>}

      <div className="mt-6">
        <SubmitButton />
      </div>

      <p className="mt-5 text-center text-sm text-ink-soft">
        还没有账号？
        <Link href={registerHref} className="ml-1 text-maple hover:text-maple-bright">立即注册</Link>
      </p>
    </form>
  );
}
