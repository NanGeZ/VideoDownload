import type { SessionUser } from './auth';

/**
 * 后台模块权限矩阵（角色 → 可访问模块）
 * 角色：SUPER_ADMIN / CONTENT_ADMIN / COMMUNITY_ADMIN / SHOP_ADMIN
 */
export const ADMIN_MODULES = [
  'dashboard',
  'content',
  'community',
  'shop',
  'company',
  'marketing',
  'seo',
  'system',
] as const;

export type AdminModule = (typeof ADMIN_MODULES)[number];

const ROLE_MODULES: Record<string, AdminModule[]> = {
  SUPER_ADMIN: [...ADMIN_MODULES],
  CONTENT_ADMIN: ['dashboard', 'content', 'seo'],
  COMMUNITY_ADMIN: ['dashboard', 'community'],
  SHOP_ADMIN: ['dashboard', 'shop', 'marketing'],
};

export function canAccessModule(user: SessionUser | null, module: AdminModule) {
  if (!user) return false;
  const allowed = ROLE_MODULES[user.role] ?? [];
  return allowed.includes(module);
}

export function isAdminRole(role: string) {
  return role in ROLE_MODULES;
}
