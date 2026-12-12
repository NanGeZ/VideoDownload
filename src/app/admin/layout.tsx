import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { ADMIN_MODULES, canAccessModule } from '@/lib/permissions';
import { AdminShell } from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

/** 后台入口守卫：未登录跳转登录页，无权限跳转首页 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=/admin');
  if (user.role === 'USER') redirect('/');

  const allowedModules = ADMIN_MODULES.filter((m) => canAccessModule(user, m));

  return (
    <AdminShell
      userName={user.nickname}
      userRole={user.role}
      allowedModules={allowedModules}
    >
      {children}
    </AdminShell>
  );
}
