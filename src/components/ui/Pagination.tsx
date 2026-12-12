import Link from 'next/link';
import { cn } from '@/lib/utils';

/** 语义化分页组件（生成稳定可抓取的页码链接） */
export function Pagination({
  page,
  totalPages,
  basePath,
  query = {},
}: {
  page: number;
  totalPages: number;
  basePath: string;
  query?: Record<string, string | number | undefined>;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== '' && k !== 'page') params.set(k, String(v));
    }
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return `${basePath}${qs ? `?${qs}` : ''}`;
  };

  const window: number[] = [];
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, page + 2);
  for (let i = from; i <= to; i++) window.push(i);

  return (
    <nav className="mt-10 flex items-center justify-center gap-2" aria-label="分页导航">
      {page > 1 ? (
        <Link className="page-btn" href={href(page - 1)}>
          上一页
        </Link>
      ) : (
        <span className="page-btn opacity-40">上一页</span>
      )}
      {from > 1 && (
        <>
          <Link className="page-btn" href={href(1)}>1</Link>
          {from > 2 && <span className="px-1 text-ink-faint">…</span>}
        </>
      )}
      {window.map((p) => (
        <Link
          key={p}
          href={href(p)}
          className={cn('page-btn', p === page && 'page-btn-active')}
          aria-current={p === page ? 'page' : undefined}
        >
          {p}
        </Link>
      ))}
      {to < totalPages && (
        <>
          {to < totalPages - 1 && <span className="px-1 text-ink-faint">…</span>}
          <Link className="page-btn" href={href(totalPages)}>{totalPages}</Link>
        </>
      )}
      {page < totalPages ? (
        <Link className="page-btn" href={href(page + 1)}>
          下一页
        </Link>
      ) : (
        <span className="page-btn opacity-40">下一页</span>
      )}
    </nav>
  );
}
