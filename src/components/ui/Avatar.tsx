import { cn } from '@/lib/utils';

export function Avatar({
  nickname,
  avatarUrl,
  size = 'md',
  className,
}: {
  nickname: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-16 w-16 text-lg' };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-forest-mist font-display text-forest',
        sizes[size],
        className,
      )}
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={nickname} className="h-full w-full object-cover" />
      ) : (
        nickname.slice(0, 1)
      )}
    </span>
  );
}
