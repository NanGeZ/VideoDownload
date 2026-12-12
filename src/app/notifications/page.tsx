import Link from 'next/link';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { cn, formatDate, formatRelative } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { markNotificationsReadAction } from '@/lib/actions/community';

export const dynamic = 'force-dynamic';

const PER_PAGE = 20;

const TYPE_BADGE: Record<string, { label: string; className: string }> = {
  REPLY: { label: '回复', className: 'badge-forest' },
  LIKE: { label: '点赞', className: 'badge-maple' },
  FOLLOW: { label: '关注', className: 'badge-forest' },
  ACCEPTED: { label: '采纳', className: 'badge-gold' },
  SYSTEM: { label: '系统', className: 'badge-neutral' },
  CORRECTION: { label: '纠错', className: 'badge-warn' },
};

export async function generateMetadata() {
  return buildMetadata({
    title: '消息通知 - 枫友圈',
    description: '查看枫友圈的回复、点赞、关注与系统通知。',
    path: '/notifications',
    noIndex: true,
  });
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=%2Fnotifications');

  // 进入消息页即全部置为已读
  await markNotificationsReadAction();

  const page = Math.max(1, Number(searchParams.page) || 1);
  const [total, items] = await Promise.all([
    db.notification.count({ where: { userId: user.id } }),
    db.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: PER_PAGE,
      skip: (page - 1) * PER_PAGE,
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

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
            <span className="text-ink-soft">消息通知</span>
          </li>
        </ol>
      </nav>

      <div className="mx-auto max-w-3xl">
        <SectionHeader
          kicker="Notifications"
          title="消息通知"
          description="回复、点赞、关注与系统消息都会出现在这里。"
        />

        {items.length > 0 ? (
          <ul className="space-y-3">
            {items.map((n) => {
              const badge = TYPE_BADGE[n.type] ?? { label: '消息', className: 'badge-neutral' };
              const isRecent = Date.now() - n.createdAt.getTime() < 24 * 60 * 60 * 1000;
              const body = (
                <div
                  className={cn(
                    'flex gap-4 rounded-lg border px-5 py-4 transition-colors',
                    isRecent
                      ? 'border-maple/30 bg-maple-blush/40'
                      : 'border-warm-line bg-cream-paper',
                    n.link && 'hover:border-forest/40',
                  )}
                >
                  <span className={cn('shrink-0 self-start', badge.className)}>{badge.label}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-forest">{n.title}</p>
                    {n.content && (
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-soft">{n.content}</p>
                    )}
                    <p className="mt-2 text-xs text-ink-faint">
                      <time dateTime={n.createdAt.toISOString()}>{formatRelative(n.createdAt)}</time>
                      <span className="ml-2">{formatDate(n.createdAt, true)}</span>
                      {isRecent && <span className="badge-maple ml-2">新消息</span>}
                    </p>
                  </div>
                </div>
              );
              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link href={n.link} className="block">{body}</Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="暂无消息" description="关注社区动态，与大家互动就会收到消息。" />
        )}

        <Pagination page={page} totalPages={totalPages} basePath="/notifications" />
      </div>
    </div>
  );
}
