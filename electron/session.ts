/** 主进程登录会话（单机单活动用户） */
import type { LoginUser } from '../shared/types';

let current: LoginUser | null = null;

export const session = {
  set(user: LoginUser | null): void {
    current = user;
  },
  get(): LoginUser | null {
    return current;
  },
  require(): LoginUser {
    if (!current) throw new Error('未登录，请先登录系统');
    return current;
  },
  can(permission: string): boolean {
    if (!current) return false;
    return current.permissions.includes(permission);
  },
};
