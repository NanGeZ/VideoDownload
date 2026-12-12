import Link from 'next/link';

interface BannerItem {
  id: number;
  title: string;
  subtitle?: string | null;
  imageUrl: string;
  linkUrl?: string | null;
}

/** 首屏 Hero：CSS 交互轮播（无 JS 依赖）+ 品牌宣传 + 全站搜索 + 双 CTA */
export function HeroCarousel({ banners }: { banners: BannerItem[] }) {
  const slides: BannerItem[] = banners.length > 0
    ? banners
    : [
        {
          id: 0,
          title: '让每一位植物爱好者，都能找到属于自己的绿色世界',
          subtitle:
            '枫友圈 —— 专注日本枫树的专业知识社区：品种百科、种植养护、品种鉴定与爱好者交流，由亿园生态农业有限公司倾力打造。',
          imageUrl: '/images/hero-1.svg',
          linkUrl: '/wiki',
        },
      ];

  return (
    <section className="relative overflow-hidden border-b border-warm-line bg-cream" aria-label="首页焦点">
      <div className="container-site">
        <div className="hero-stage relative min-h-[540px] lg:min-h-[620px]">
          {slides.map((banner, i) => (
            <input
              key={banner.id}
              type="radio"
              name="hero-picker"
              id={`hero-pick-${banner.id}`}
              defaultChecked={i === 0}
              className="sr-only"
              aria-hidden
            />
          ))}

          {slides.map((banner, i) => {
            const prev = slides[(i - 1 + slides.length) % slides.length];
            const next = slides[(i + 1) % slides.length];
            return (
              <div key={banner.id} className="hero-panel" data-index={i}>
                <div className="grid items-center gap-8 py-12 lg:grid-cols-[1.05fr_1.2fr] lg:gap-12 lg:py-16">
                  <div className="relative z-10">
                    <p className="label-en animate-rise">Acer Palmatum · 枫友圈</p>
                    <h1 className="animate-rise animate-delay-100 mt-5 text-4xl font-bold leading-[1.18] tracking-tight text-forest sm:text-5xl lg:text-[52px]">
                      {banner.title}
                    </h1>
                    {banner.subtitle && (
                      <p className="animate-rise animate-delay-200 mt-5 max-w-xl text-base leading-[1.9] text-ink-soft">
                        {banner.subtitle}
                      </p>
                    )}

                    <form action="/search" method="get" className="animate-rise animate-delay-300 mt-8 flex max-w-xl items-center gap-2 rounded-full border border-warm-line bg-cream-paper p-1.5 shadow-card">
                      <svg className="ml-3 h-5 w-5 shrink-0 text-ink-faint" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                        <circle cx="11" cy="11" r="7" />
                        <path d="M20 20l-3.5-3.5" />
                      </svg>
                      <input
                        name="q"
                        placeholder="搜索枫树品种、养护知识、商品…"
                        className="w-full bg-transparent py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
                        aria-label="全站搜索"
                      />
                      <button type="submit" className="btn-primary btn-sm shrink-0">搜索</button>
                    </form>

                    <div className="animate-rise animate-delay-400 mt-7 flex flex-wrap items-center gap-3">
                      <Link href="/wiki" className="btn-primary">进入枫树百科</Link>
                      <Link href="/forum" className="btn-ghost">加入社区交流</Link>
                    </div>
                  </div>

                  <div className="relative">
                    <div className="overflow-hidden rounded-2xl border border-warm-line shadow-lift">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={banner.imageUrl}
                        alt={banner.title}
                        className="aspect-[4/3] w-full object-cover lg:aspect-[16/11]"
                      />
                    </div>
                    {banner.linkUrl && (
                      <Link
                        href={banner.linkUrl}
                        className="absolute bottom-4 right-4 rounded-full bg-cream-paper/90 px-4 py-2 text-xs text-forest shadow-card hover:bg-cream-paper"
                      >
                        了解更多 →
                      </Link>
                    )}
                    <div className="absolute -left-4 -top-4 hidden h-16 w-16 rounded-full border border-maple/25 lg:block" aria-hidden />
                  </div>
                </div>

                {slides.length > 1 && (
                  <>
                    <label htmlFor={`hero-pick-${prev.id}`} className="hero-nav hero-nav-prev" aria-label="上一张">‹</label>
                    <label htmlFor={`hero-pick-${next.id}`} className="hero-nav hero-nav-next" aria-label="下一张">›</label>
                  </>
                )}
              </div>
            );
          })}

          {slides.length > 1 && (
            <div className="hero-dots absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 gap-2">
              {slides.map((banner, i) => (
                <label
                  key={banner.id}
                  htmlFor={`hero-pick-${banner.id}`}
                  className="hero-dot h-1.5 w-8 cursor-pointer rounded-full bg-warm-line transition-colors hover:bg-ink-faint"
                  aria-label={`切换到第 ${i + 1} 张`}
                  data-index={i}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 纯 CSS 轮播交互 */}
      <style>{`
        .hero-panel { display: none; }
        ${slides.map((s, i) => `#hero-pick-${s.id}:checked ~ .hero-panel[data-index="${i}"] { display: block; animation: rise .55s cubic-bezier(.22,1,.36,1) both; }`).join('\n')}
        ${slides.map((s, i) => `#hero-pick-${s.id}:checked ~ .hero-dots .hero-dot[data-index="${i}"] { background: #B23A2E; }`).join('\n')}
        .hero-nav {
          display: flex; position: absolute; top: 50%; transform: translateY(-50%);
          width: 40px; height: 40px; align-items: center; justify-content: center;
          border-radius: 9999px; background: rgba(253,251,246,.85); border: 1px solid #D8CFBE;
          color: #2A2E28; cursor: pointer; font-size: 22px; line-height: 1; z-index: 10;
        }
        .hero-nav:hover { background: #1F3D2B; color: #F7F3EA; }
        .hero-nav-prev { left: 8px; }
        .hero-nav-next { right: 8px; }
      `}</style>
    </section>
  );
}
