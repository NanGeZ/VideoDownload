'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { createSession, destroySession, getClientIp, hashPassword, verifyPassword } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { recordEvent } from '@/lib/analytics';

export interface ActionState {
  ok?: boolean;
  error?: string;
  success?: string;
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const account = String(formData.get('account') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const redirectTo = String(formData.get('redirect') || '/');

  if (!account || !password) return { error: '请输入账号和密码' };

  const ip = getClientIp();
  const limit = rateLimit(`login:${ip}`, 10, 60_000);
  if (!limit.ok) return { error: '尝试过于频繁，请稍后再试' };

  const user = await db.user.findFirst({
    where: { OR: [{ phone: account }, { email: account }] },
  });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: '账号或密码不正确' };
  }
  if (user.status === 'BANNED') return { error: '该账号已被封禁，如有疑问请联系管理员' };

  await createSession(user.id);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await db.operationLog.create({
    data: { userId: user.id, action: 'user.login', ip },
  });

  redirect(redirectTo.startsWith('/') ? redirectTo : '/');
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const nickname = String(formData.get('nickname') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const redirectTo = String(formData.get('redirect') || '/');

  if (nickname.length < 2 || nickname.length > 24) return { error: '昵称长度需在 2-24 个字符之间' };
  if (!phone && !email) return { error: '请至少填写手机号或邮箱' };
  if (phone && !/^1\d{10}$/.test(phone)) return { error: '手机号格式不正确' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: '邮箱格式不正确' };
  if (password.length < 8) return { error: '密码至少 8 位' };

  const ip = getClientIp();
  const limit = rateLimit(`register:${ip}`, 5, 60_000 * 10);
  if (!limit.ok) return { error: '注册过于频繁，请稍后再试' };

  const exists = await db.user.findFirst({
    where: { OR: [{ phone: phone || undefined }, { email: email || undefined }] },
  });
  if (exists) return { error: '该手机号或邮箱已注册' };

  const user = await db.user.create({
    data: {
      nickname,
      phone: phone || null,
      email: email || null,
      passwordHash: hashPassword(password),
    },
  });

  await recordEvent('REGISTER', {
    userId: user.id,
    path: '/register',
    source: String(formData.get('source') ?? '') || null,
  });
  await createSession(user.id);
  redirect(redirectTo.startsWith('/') ? redirectTo : '/');
}

export async function logoutAction() {
  await destroySession();
  revalidatePath('/', 'layout');
  redirect('/');
}
