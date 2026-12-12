'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';

/** 后台页面标题 */
export function AdminHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold text-forest">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

/** 后台卡片容器 */
export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('rounded-lg border border-warm-line bg-cream-paper p-5', className)}>{children}</div>;
}

/** 后台数据表格 */
export function DataTable({
  head,
  children,
}: {
  head: React.ReactNode[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-warm-line bg-cream-paper">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-warm-line bg-cream/70">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-3 font-medium text-forest">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-warm-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn('px-4 py-3 align-middle text-ink', className)}>{children}</td>;
}

/** 状态徽章 */
export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PUBLISHED: 'badge-forest',
    ON_SALE: 'badge-forest',
    ACTIVE: 'badge-forest',
    VISIBLE: 'badge-forest',
    COMPLETED: 'badge-forest',
    VERIFIED: 'badge-forest',
    PENDING: 'badge-warn',
    DRAFT: 'badge-neutral',
    SHIPPED: 'badge-gold',
    CONFIRMED: 'badge-gold',
    ACCEPTED: 'badge-forest',
    REJECTED: 'badge-maple',
    HIDDEN: 'badge-neutral',
    DELETED: 'badge-neutral',
    OFF_SALE: 'badge-neutral',
    CANCELLED: 'badge-neutral',
    BANNED: 'badge-maple',
    AFTER_SALE: 'badge-maple',
    RESOLVED: 'badge-forest',
    DISMISSED: 'badge-neutral',
  };
  return <span className={map[status] || 'badge-neutral'}>{status}</span>;
}

/** 表单字段 */
export function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1 text-sm font-medium text-forest">
        {label}
        {required && <span className="text-maple">*</span>}
        {hint && <span className="font-normal text-ink-faint">（{hint}）</span>}
      </span>
      {children}
    </label>
  );
}

/** 后台搜索栏（GET 表单） */
export function SearchBar({ action, placeholder = '搜索…', defaultValue = '' }: { action: string; placeholder?: string; defaultValue?: string }) {
  return (
    <form action={action} method="get" className="flex items-center gap-2">
      <input name="q" defaultValue={defaultValue} placeholder={placeholder} className="input max-w-xs" />
      <button type="submit" className="btn-primary btn-sm">搜索</button>
    </form>
  );
}

/** 标签页（链接式） */
export function Tabs({ tabs, active }: { tabs: Array<{ label: string; href: string }>; active: string }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={cn(
            'rounded-full border px-4 py-1.5 text-sm transition-colors',
            tab.href === active
              ? 'border-forest bg-forest text-cream'
              : 'border-warm-line bg-cream-paper text-ink-soft hover:border-forest/40 hover:text-forest',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}

/** 操作按钮（带确认） */
export function ActionButton({
  action,
  children,
  confirm,
  className,
}: {
  action: (formData: FormData) => void | Promise<void>;
  children: React.ReactNode;
  confirm?: string;
  className?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="inline"
    >
      <button type="submit" className={cn('btn-ghost btn-sm', className)}>
        {children}
      </button>
    </form>
  );
}

/** 分页输入（配合列表页 page 参数） */
export function PagerInfo({ page, total, perPage }: { page: number; total: number; perPage: number }) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  return (
    <p className="mt-4 text-xs text-ink-faint">
      第 {page} / {totalPages} 页 · 共 {total} 条
    </p>
  );
}
