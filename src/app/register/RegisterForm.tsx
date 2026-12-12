'use client';

import Link from 'next/link';
import { useFormState, useFormStatus } from 'react-dom';
import { registerAction, type ActionState } from '@/lib/actions/auth';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-maple w-full" disabled={pending}>
      {pending ? '注册中…' : '注册'}
    </button>
  );
}

export function RegisterForm({ redirect, source }: { redirect: string; source: string }) {
  const [state, formAction] = useFormState<ActionState, FormData>(registerAction, {});
  const loginHref = `/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`;

  return (
    <form action={formAction} className="card p-8">
      <h2 className="text-xl font-bold text-forest">加入枫友圈</h2>
      <p className="mt-1.5 text-sm text-ink-soft">创建账号，与万千植物爱好者一起交流成长。</p>

      <input type="hidden" name="redirect" value={redirect} />
      <input type="hidden" name="source" value={source} />

      <div className="mt-6">
        <label htmlFor="reg-nickname" className="text-sm font-medium text-forest">昵称</label>
        <input
          id="reg-nickname"
          name="nickname"
          type="text"
          required
          minLength={2}
          maxLength={24}
          placeholder="2-24 个字符，社区中展示的名字"
          className="input mt-2"
        />
      </div>

      <div className="mt-5">
        <label htmlFor="reg-phone" className="text-sm font-medium text-forest">手机号</label>
        <input
          id="reg-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="选填，手机号与邮箱至少填一项"
          className="input mt-2"
        />
      </div>

      <div className="mt-5">
        <label htmlFor="reg-email" className="text-sm font-medium text-forest">邮箱</label>
        <input
          id="reg-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="选填，手机号与邮箱至少填一项"
          className="input mt-2"
        />
      </div>

      <div className="mt-5">
        <label htmlFor="reg-password" className="text-sm font-medium text-forest">密码</label>
        <input
          id="reg-password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="至少 8 位"
          className="input mt-2"
        />
      </div>

      {state.error && <p className="mt-4 text-sm text-maple">{state.error}</p>}

      <div className="mt-6">
        <SubmitButton />
      </div>

      <p className="mt-5 text-center text-sm text-ink-soft">
        已有账号？
        <Link href={loginHref} className="ml-1 text-maple hover:text-maple-bright">直接登录</Link>
      </p>
    </form>
  );
}
