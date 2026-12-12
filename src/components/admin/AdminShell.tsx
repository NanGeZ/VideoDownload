'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { AdminModule } from '@/lib/permissions';

export interface AdminNavItem {
  module: AdminModule;
  label: string;
  href: string;
  children?: Array<{ label: string; href: string }>;
}

export const ADMIN_NAV: AdminNavItem[] = [
  { module: 'dashboard', label: '仪表盘', href: '/admin' },
  {
    module: 'content',
    label: '内容管理',
    href: '/admin/content',
    children: [
      { label: '文章管理', href: '/admin/content/articles' },
      { label: '品种百科', href: '/admin/content/species' },
      { label: '页面管理', href: '/admin/content/pages' },
      { label: '分类管理', href: '/admin/content/categories' },
      { label: '纠错审核', href: '/admin/content/corrections' },
    ],
  },
  {
    module: 'community',
    label: '社区管理',
    href: '/admin/community',
    children: [
      { label: '用户管理', href: '/admin/community/users' },
      { label: '帖子管理', href: '/admin/community/posts' },
      { label: '评论管理', href: '/admin/community/comments' },
      { label: '举报管理', href: '/admin/community/reports' },
    ],
  },
  {
    module: 'shop',
    label: '商品管理',
    href: '/admin/shop',
    children: [
      { label: '商品列表', href: '/admin/shop/products' },
      { label: '订单管理', href: '/admin/shop/orders' },
      { label: '商品分类', href: '/admin/shop/categories' },
    ],
  },
  { module: 'company', label: '企业管理', href: '/admin/company' },
  {
    module: 'marketing',
    label: '营销管理',
    href: '/admin/marketing',
    children: [
      { label: '首页 Banner', href: '/admin/marketing/banners' },
      { label: '首页模块', href: '/admin/marketing/modules' },
      { label: '推荐位', href: '/admin/marketing/featured' },
    ],
  },
  {
    module: 'seo',
    label: 'SEO / GEO',
    href: '/admin/seo',
    children: [
      { label: 'SEO 默认配置', href: '/admin/seo/settings' },
      { label: '搜索与收录', href: '/admin/seo/indexing' },
    ],
  },
  {
    module: 'system',
    label: '系统设置',
    href: '/admin/system',
    children: [
      { label: '站点设置', href: '/admin/system/settings' },
      { label: '管理员与权限', href: '/admin/system/admins' },
      { label: '操作日志', href: '/admin/system/logs' },
    ],
  },
];

/** 后台侧边栏 + 顶栏（客户端组件，支持移动端折叠） */
export function AdminShell({
  userName,
  userRole,
  allowedModules,
  children,
}: {
  userName: string;
  userRole: string;
  allowedModules: AdminModule[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = ADMIN_NAV.filter((item) => allowedModules.includes(item.module));

  return (
    <div className="min-h-screen bg-[#F4F1EA] lg:flex">
      {/* 侧边栏 */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 overflow-y-auto bg-forest-deep text-cream/85 transition-transform lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-2.5 border-b border-cream/10 px-5 py-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-mark.svg" alt="" className="h-8 w-8" />
          <div>
            <p className="font-display text-base font-bold text-cream">枫友圈 · 管理后台</p>
            <p className="text-[10px] uppercase tracking-label text-cream/45">{userRole}</p>
          </div>
        </div>
        <nav className="p-3">
          {nav.map((item) => {
            const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            return (
              <div key={item.href} className="mb-1">
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'block rounded-md px-3.5 py-2.5 text-sm transition-colors',
                    active ? 'bg-forest text-cream' : 'text-cream/75 hover:bg-forest/60 hover:text-cream',
                  )}
                >
                  {item.label}
                </Link>
                {item.children && active && (
                  <div className="ml-3 mt-1 space-y-0.5 border-l border-cream/15 pl-3">
                    {item.children.map((child) => {
                      const childActive = pathname === child.href || pathname.startsWith(child.href + '/');
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setOpen(false)}
                          className={cn(
                            'block rounded px-2.5 py-1.5 text-xs transition-colors',
                            childActive ? 'text-gold' : 'text-cream/60 hover:text-cream',
                          )}
                        >
                          {child.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      {open && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="关闭菜单"
        />
      )}

      {/* 主区域 */}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-warm-line bg-cream-paper/95 px-5">
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-md text-forest lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="打开后台菜单"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <p className="truncate text-sm text-ink-soft">当前管理员：{userName}</p>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/" target="_blank" className="text-ink-soft hover:text-forest">查看前台 ↗</Link>
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="text-ink-soft hover:text-maple">退出</button>
            </form>
          </div>
        </header>
        <div className="p-5 lg:p-8">{children}</div>
      </div>
    </div>
  );
}
