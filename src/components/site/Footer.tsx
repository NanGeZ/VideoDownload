import Link from 'next/link';
import type { SiteConfig } from '@/lib/settings';

/** 页脚：企业信息 / 网站地图 / 备案 / 官方抖音 / 友情链接 */
export function Footer({ config }: { config: SiteConfig }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-20 border-t border-warm-line bg-forest-deep text-cream/85">
      <div className="container-site grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-mark.svg" alt="" className="h-9 w-9" />
            <div>
              <p className="font-display text-lg font-bold text-cream">{config.siteName}</p>
              <p className="text-[10px] uppercase tracking-label text-cream/50">Maple Friends</p>
            </div>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/70">
            {config.company}旗下专业植物社区。专注日本枫树品种知识分享、种植养护交流与优质苗木供应。
          </p>
          <p className="mt-4 font-display text-sm italic text-gold">
            让每一位植物爱好者都能找到属于自己的绿色世界。
          </p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-label text-cream/50">网站导航</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-gold" href="/wiki">枫树百科</Link></li>
            <li><Link className="hover:text-gold" href="/guide">种植养护</Link></li>
            <li><Link className="hover:text-gold" href="/forum">交流社区</Link></li>
            <li><Link className="hover:text-gold" href="/identify">品种鉴定</Link></li>
            <li><Link className="hover:text-gold" href="/shop">植物商城</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs uppercase tracking-label text-cream/50">关于企业</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-gold" href="/about">关于我们</Link></li>
            <li><Link className="hover:text-gold" href="/nursery">苗圃基地</Link></li>
            <li><Link className="hover:text-gold" href="/technology">组培技术</Link></li>
            <li><Link className="hover:text-gold" href="/contact">联系我们</Link></li>
            <li><Link className="hover:text-gold" href="/sitemap">网站地图</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs uppercase tracking-label text-cream/50">联系我们</p>
          <ul className="mt-4 space-y-2.5 text-sm text-cream/75">
            {config.phone && <li>电话：{config.phone}</li>}
            {config.email && <li>邮箱：{config.email}</li>}
            {config.address && <li>地址：{config.address}</li>}
            {config.douyinUrl && (
              <li>
                抖音：
                <a href={config.douyinUrl} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">
                  {config.douyinName || '官方抖音号'}
                </a>
              </li>
            )}
          </ul>
          {config.wechatQr && (
            <div className="mt-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={config.wechatQr} alt="客服微信二维码" className="h-24 w-24 rounded-md bg-cream p-1" />
              <p className="mt-1.5 text-xs text-cream/60">{config.wechatName || '扫码添加客服微信'}</p>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-cream/10">
        <div className="container-site flex flex-col gap-3 py-6 text-xs text-cream/55 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span>© {year} {config.company}</span>
            <Link href="/privacy" className="hover:text-cream/80">隐私政策</Link>
            <Link href="/terms" className="hover:text-cream/80">用户协议</Link>
            <Link href="/llms.txt" className="hover:text-cream/80">llms.txt</Link>
            {config.icp && (
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer" className="hover:text-cream/80">
                {config.icp}
              </a>
            )}
            {config.police && <span>{config.police}</span>}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-cream/40">友情链接：</span>
            <a href="/wiki" className="hover:text-cream/80">日本枫树百科</a>
            <a href="/guide" className="hover:text-cream/80">枫树养护指南</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
