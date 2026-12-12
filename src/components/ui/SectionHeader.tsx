import Link from 'next/link';
import { cn } from '@/lib/utils';

/** 杂志式栏目标题：英文小标 + 中文大标 + 说明 + 右侧链接 */
export function SectionHeader({
  kicker,
  title,
  description,
  more,
  moreLabel = '查看全部',
  className,
}: {
  kicker: string;
  title: string;
  description?: string;
  more?: string;
  moreLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn('mb-8', className)}>
      <div className="section-kicker mb-3">
        <span className="label-en">{kicker}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold leading-tight sm:text-3xl">{title}</h2>
          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{description}</p>
          )}
        </div>
        {more && (
          <Link href={more} className="link-grow shrink-0 text-sm text-ink-soft">
            {moreLabel} →
          </Link>
        )}
      </div>
    </div>
  );
}
