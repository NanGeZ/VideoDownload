import { cookies, headers } from 'next/headers';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { db } from './db';

export const SESSION_COOKIE = 'fyq_session';
const SESSION_DAYS = 30;

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

/** 创建会话并写入 httpOnly Cookie（在 Server Action / Route Handler 中调用） */
export async function createSession(userId: number) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { token, userId, expiresAt } });
  // Secure 标记跟随站点协议：仅在 HTTPS 站点启用，避免 http 环境（本地/内网）下 Cookie 被浏览器拒绝
  const secure =
    (process.env.NEXT_PUBLIC_SITE_URL || '').startsWith('https://') ||
    headers().get('x-forwarded-proto') === 'https';
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { token } });
  }
  cookies().delete(SESSION_COOKIE);
}

/** 获取当前登录用户（含角色），未登录返回 null */
export async function getCurrentUser() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { token }, include: { user: true } });
  if (!session || session.expiresAt < new Date() || session.user.status !== 'ACTIVE') return null;
  return session.user;
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

const ADMIN_ROLES = ['SUPER_ADMIN', 'CONTENT_ADMIN', 'COMMUNITY_ADMIN', 'SHOP_ADMIN'];

export function isAdmin(user: SessionUser | null) {
  return !!user && ADMIN_ROLES.includes(user.role);
}

export function hasRole(user: SessionUser | null, ...roles: string[]) {
  return !!user && roles.includes(user.role);
}

export function getClientIp() {
  const h = headers();
  const forwarded = h.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}
