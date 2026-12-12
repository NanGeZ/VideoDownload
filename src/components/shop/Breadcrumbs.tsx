import Link from 'next/link';

/** 面包屑导航（杂志式细分隔线） */
export function Breadcrumbs({ items }: { items: Array<{ name: string; href?: string }> }) {
  return (
    <nav aria-label="面包屑" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
      {items.map((item, i) => (
        <span key={`${item.name}-${i}`} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden>/</span>}
          {item.href ? (
            <Link href={item.href} className="hover:text-forest">{item.name}</Link>
          ) : (
            <span className="text-ink-soft">{item.name}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
