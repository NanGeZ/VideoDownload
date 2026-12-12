'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { MAIN_NAV } from './nav';

export interface HeaderUser {
  id: number;
  nickname: string;
  avatarUrl?: string | null;
  role: string;
}

export function Header({
  user,
  siteName,
  logoUrl,
  cartCount = 0,
  liveStatus = 'OFF',
}: {
  user: HeaderUser | null;
  siteName: string;
  logoUrl: string;
  cartCount: number;
  liveStatus: string;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-warm-line bg-cream-paper/95 backdrop-blur-[2px]">
      {/* 顶部信息条 */}
      <div className="hidden border-b border-warm-line/60 bg-cream/80 lg:block">
        <div className="container-site flex h-9 items-center justify-between text-xs text-ink-soft">
          <span>亿园生态农业有限公司 · 让每一位植物爱好者都能找到属于自己的绿色世界</span>
          <div className="flex items-center gap-5">
            {liveStatus === 'LIVE' && (
              <Link href="/live" className="flex items-center gap-1.5 text-maple">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-maple opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-maple" />
                </span>
                直播中
              </Link>
            )}
            <Link href="/notifications" className="hover:text-forest">消息</Link>
            {!user && <Link href="/login" className="hover:text-forest">登录</Link>}
            {!user && <Link href="/register" className="text-maple hover:text-maple-bright">注册</Link>}
          </div>
        </div>
      </div>

      {/* 主导航 */}
      <div className="container-site flex h-16 items-center justify-between gap-4 lg:h-[72px]">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl || '/images/logo-mark.svg'} alt={`${siteName} 标志`} className="h-9 w-9" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-bold tracking-wide text-forest">{siteName}</span>
            <span className="mt-0.5 hidden text-[9px] uppercase tracking-label text-ink-faint sm:block">
              Maple Friends · Plant Community
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="主导航">
          {MAIN_NAV.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative rounded-full px-3.5 py-2 text-sm transition-colors',
                  active ? 'bg-forest-mist font-medium text-forest' : 'text-ink-soft hover:text-forest',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-forest-mist hover:text-forest"
            aria-label="全站搜索"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
          </button>

          <Link href="/cart" className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-forest-mist hover:text-forest" aria-label="购物车">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M3 4h2l2.4 12.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6" />
              <circle cx="9.5" cy="20" r="1.3" />
              <circle cx="17" cy="20" r="1.3" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-maple px-1 text-[10px] text-white">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="group relative">
              <button type="button" className="flex items-center gap-2 rounded-full border border-warm-line py-1 pl-1 pr-3">
                <Avatar nickname={user.nickname} avatarUrl={user.avatarUrl} size="sm" />
                <span className="max-w-20 truncate text-sm text-ink">{user.nickname}</span>
              </button>
              <div className="invisible absolute right-0 top-full z-30 w-44 translate-y-1 rounded-lg border border-warm-line bg-cream-paper p-1.5 opacity-0 shadow-lift transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                <Link href={`/u/${user.id}`} className="block rounded-md px-3 py-2 text-sm text-ink hover:bg-forest-mist">个人主页</Link>
                <Link href="/notifications" className="block rounded-md px-3 py-2 text-sm text-ink hover:bg-forest-mist">消息通知</Link>
                <Link href="/orders" className="block rounded-md px-3 py-2 text-sm text-ink hover:bg-forest-mist">我的订单</Link>
                <Link href="/account" className="block rounded-md px-3 py-2 text-sm text-ink hover:bg-forest-mist">账号设置</Link>
                {user.role !== 'USER' && (
                  <Link href="/admin" className="block rounded-md px-3 py-2 text-sm text-maple hover:bg-maple-blush">管理后台</Link>
                )}
                <form action="/api/auth/logout" method="post">
                  <button type="submit" className="block w-full rounded-md px-3 py-2 text-left text-sm text-ink-soft hover:bg-forest-mist">
                    退出登录
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <Link href="/login" className="btn-primary btn-sm hidden sm:inline-flex">
              登录 / 注册
            </Link>
          )}

          <Link href="/post/new" className="btn-maple btn-sm hidden sm:inline-flex">
            发布
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-forest lg:hidden"
            aria-label="打开导航菜单"
            aria-expanded={menuOpen}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* 搜索条 */}
      {searchOpen && (
        <div className="border-t border-warm-line/60 bg-cream-paper">
          <form action="/search" method="get" className="container-site flex items-center gap-3 py-3">
            <input
              name="q"
              autoFocus
              placeholder="搜索品种、养护文章、帖子、商品…"
              className="input flex-1"
            />
            <button type="submit" className="btn-primary btn-sm">搜索</button>
          </form>
        </div>
      )}

      {/* 移动端菜单 */}
      {menuOpen && (
        <nav className="border-t border-warm-line bg-cream-paper lg:hidden" aria-label="移动端导航">
          <div className="container-site grid grid-cols-2 gap-2 py-4">
            {MAIN_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm text-ink hover:bg-forest-mist"
              >
                {item.label}
              </Link>
            ))}
            <Link href="/post/new" onClick={() => setMenuOpen(false)} className="btn-maple btn-sm col-span-2">
              发布内容
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
