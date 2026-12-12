import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { formatDate } from '@/lib/utils';
import { ProfileForm } from './ProfileForm';
import { PasswordForm } from './PasswordForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return buildMetadata({
    title: '账号设置 - 枫友圈',
    description: '管理枫友圈账号的个人资料、头像与登录密码。',
    path: '/account',
    noIndex: true,
  });
}

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=%2Faccount');

  return (
    <div className="container-site py-12">
      {/* 面包屑 */}
      <nav aria-label="面包屑" className="mb-8 text-xs text-ink-faint">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-forest">首页</Link>
          </li>
          <li aria-hidden className="flex items-center gap-1.5">
            <span>/</span>
            <span className="text-ink-soft">账号设置</span>
          </li>
        </ol>
      </nav>

      <div className="section-kicker mb-3">
        <span className="label-en">Account</span>
      </div>
      <h1 className="text-3xl font-bold leading-tight">账号设置</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
        管理你的个人资料与账号安全。修改后的资料会同步展示在
        <Link href={`/u/${user.id}`} className="mx-1 link-grow text-forest">你的主页</Link>
        与社区互动中。
      </p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-8">
          <ProfileForm
            initial={{
              nickname: user.nickname,
              bio: user.bio ?? '',
              avatarUrl: user.avatarUrl ?? null,
            }}
          />
          <PasswordForm />
        </div>

        {/* 账号信息（只读） */}
        <div className="card p-6 sm:p-8">
          <div className="section-kicker mb-3">
            <span className="label-en">Account Info</span>
          </div>
          <h2 className="text-xl font-bold text-forest">账号信息</h2>
          <dl className="mt-6 space-y-5">
            <div>
              <dt className="text-xs text-ink-faint">手机号</dt>
              <dd className="mt-1 text-sm text-ink">{user.phone || '未绑定'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">邮箱</dt>
              <dd className="mt-1 text-sm text-ink">{user.email || '未绑定'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">注册时间</dt>
              <dd className="mt-1 text-sm text-ink">{formatDate(user.createdAt, true)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">当前等级</dt>
              <dd className="mt-1 flex items-center gap-2">
                <span className="badge-gold">Lv.{user.level}</span>
                <span className="text-sm text-ink">{user.points} 积分</span>
              </dd>
            </div>
          </dl>
          <p className="mt-6 border-t border-warm-line pt-5 text-xs leading-relaxed text-ink-faint">
            如需解绑手机号 / 邮箱或注销账号，请通过站点联系方式联系管理员处理。
          </p>
        </div>
      </div>
    </div>
  );
}
