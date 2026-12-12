import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container-site flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <svg width="120" height="120" viewBox="0 0 100 100" fill="none" aria-hidden>
        <path
          d="M50 12 L58 40 L79 31 L71 55 L94 58 L71 72 L86 92 L58 82 L54 96 L50 84 L46 96 L42 82 L14 92 L29 72 L6 58 L29 55 L21 31 L42 40 Z"
          fill="#E3EBE1"
          stroke="#3E6B4A"
          strokeOpacity="0.4"
          strokeWidth="2"
        />
      </svg>
      <p className="label-en mt-8">404 · Page Not Found</p>
      <h1 className="mt-3 text-3xl font-bold text-forest">这片叶子还没发芽</h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft">
        你访问的页面不存在或已被移动。不妨从下面的入口继续探索枫树的世界。
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary">返回首页</Link>
        <Link href="/wiki" className="btn-ghost">枫树百科</Link>
        <Link href="/forum" className="btn-ghost">交流社区</Link>
      </div>
    </div>
  );
}
