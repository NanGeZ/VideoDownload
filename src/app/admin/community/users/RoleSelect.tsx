'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateUserRoleAction } from '@/lib/actions/admin';

const ROLES = [
  { value: 'SUPER_ADMIN', label: '超级管理员' },
  { value: 'CONTENT_ADMIN', label: '内容管理员' },
  { value: 'COMMUNITY_ADMIN', label: '社区管理员' },
  { value: 'SHOP_ADMIN', label: '商城管理员' },
  { value: 'USER', label: '普通用户' },
];

/** 角色下拉表单：选择后直接调用 updateUserRoleAction */
export function RoleSelect({ userId, role }: { userId: number; role: string }) {
  const router = useRouter();
  const [value, setValue] = useState(role);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (value === role) return;
    setBusy(true);
    const res = await updateUserRoleAction(userId, value);
    setBusy(false);
    if (res?.error) {
      window.alert(res.error);
      setValue(role);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <select
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={busy}
        className="input min-w-[128px] py-1.5 text-xs"
      >
        {ROLES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>
      <button type="submit" disabled={busy || value === role} className="btn-ghost btn-sm">
        保存
      </button>
    </form>
  );
}
