import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return buildMetadata({
    title: '登录 - 枫友圈',
    description: '登录枫友圈账号，参与社区交流、管理收藏与种植档案。',
    path: '/login',
    noIndex: true,
  });
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: { redirect?: string };
}) {
  const redirect = searchParams.redirect?.startsWith('/') ? searchParams.redirect : '/';

  return (
    <div className="container-site py-12">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        {/* 品牌区 */}
        <div className="relative overflow-hidden rounded-2xl border border-forest/15 bg-forest-deep">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/hero-3.svg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
          <div className="relative z-10 p-10 sm:p-14">
            <p className="label-en text-gold">Maple Community</p>
            <h1 className="mt-5 text-3xl font-bold leading-snug text-cream sm:text-4xl">
              让每一位植物爱好者，
              <br />
              都能找到属于自己的绿色世界
            </h1>
            <p className="mt-6 max-w-md text-sm leading-[1.9] text-cream/75">
              枫友圈是亿园生态农业有限公司打造的专业植物社区：品种百科、种植养护、品种鉴定与爱好者交流。
              登录后即可发帖互动、关注同好、建立你的种植档案。
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/forum" className="btn-light">先去逛逛社区</Link>
              <Link href="/wiki" className="btn-light">浏览品种百科</Link>
            </div>
          </div>
        </div>

        {/* 表单区 */}
        <div className="mx-auto w-full max-w-md">
          <LoginForm redirect={redirect} />
          <p className="mt-6 text-center text-xs leading-relaxed text-ink-faint">
            登录即表示同意遵守社区规范，文明交流、友善分享。
          </p>
        </div>
      </div>
    </div>
  );
}
