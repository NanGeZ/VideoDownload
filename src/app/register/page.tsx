import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { RegisterForm } from './RegisterForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return buildMetadata({
    title: '注册 - 枫友圈',
    description: '注册枫友圈账号，加入专业植物社区：交流养护经验、鉴定品种、记录植物成长。',
    path: '/register',
    noIndex: true,
  });
}

export default function RegisterPage({
  searchParams,
}: {
  searchParams: { redirect?: string; source?: string };
}) {
  const redirect = searchParams.redirect?.startsWith('/') ? searchParams.redirect : '/';
  const source = searchParams.source ?? '';

  return (
    <div className="container-site py-12">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        {/* 品牌区 */}
        <div className="relative overflow-hidden rounded-2xl border border-forest/15 bg-forest-deep">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/hero-3.svg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
          <div className="relative z-10 p-10 sm:p-14">
            <p className="label-en text-gold">Join Us</p>
            <h1 className="mt-5 text-3xl font-bold leading-snug text-cream sm:text-4xl">
              记录每一棵枫树的四季变化，
              <br />
              与同好分享成长的喜悦
            </h1>
            <p className="mt-6 max-w-md text-sm leading-[1.9] text-cream/75">
              注册枫友圈，建立你的种植档案与成长日记；晒树、问答、品种鉴定，
              在交流中把每一棵植物养得更好。
            </p>
            <ul className="mt-8 space-y-3 text-sm text-cream/80">
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                完整的日本枫树品种百科与养护教程
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                社区共同辨认品种，互相解答养护难题
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                建立种植档案，记录浇水、施肥与四季变化
              </li>
            </ul>
          </div>
        </div>

        {/* 表单区 */}
        <div className="mx-auto w-full max-w-md">
          <RegisterForm redirect={redirect} source={source} />
          <p className="mt-6 text-center text-xs leading-relaxed text-ink-faint">
            注册即表示同意遵守社区规范。手机号与邮箱至少填写一项，用于登录与找回账号。
          </p>
        </div>
      </div>
    </div>
  );
}
