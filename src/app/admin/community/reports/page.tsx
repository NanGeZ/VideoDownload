import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate, truncate } from '@/lib/utils';
import { AdminHeader, DataTable, PagerInfo, StatusBadge, Tabs, Td } from '@/components/admin/ui';
import { ReportActions } from './ReportActions';

export const dynamic = 'force-dynamic';

const BASE = '/admin/community/reports';

const TARGET_LABELS: Record<string, string> = {
  post: '帖子',
  comment: '评论',
  product: '商品',
  species: '品种',
};

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const status = Array.isArray(searchParams.status) ? searchParams.status[0] : (searchParams.status ?? '');
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);
  const PER_PAGE = 20;

  const where = status ? { status } : {};

  const [total, reports] = await Promise.all([
    db.report.count({ where }),
    db.report.findMany({
      where,
      include: { reporter: { select: { nickname: true } } },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
  ]);

  const tabHref = (s?: string) => (s ? `${BASE}?status=${s}` : BASE);
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (p > 1) params.set('page', String(p));
    const str = params.toString();
    return str ? `${BASE}?${str}` : BASE;
  };
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div>
      <AdminHeader title="举报管理" description="社区用户举报的处理与归档" />

      <Tabs
        active={tabHref(status || undefined)}
        tabs={[
          { label: '全部', href: tabHref() },
          { label: '待处理', href: tabHref('PENDING') },
          { label: '已处理', href: tabHref('RESOLVED') },
          { label: '已忽略', href: tabHref('DISMISSED') },
        ]}
      />

      <DataTable head={['举报人', '举报目标', '原因', '详情', '时间', '状态', '处理']}>
        {reports.map((r) => (
          <tr key={r.id}>
            <Td className="whitespace-nowrap text-ink-soft">{r.reporter.nickname}</Td>
            <Td className="whitespace-nowrap">
              {r.targetType === 'post' ? (
                <Link href={`/post/${r.targetId}`} target="_blank" className="link-grow">
                  {TARGET_LABELS[r.targetType] ?? r.targetType} #{r.targetId}
                </Link>
              ) : (
                <span className="text-ink">
                  {TARGET_LABELS[r.targetType] ?? r.targetType} #{r.targetId}
                </span>
              )}
            </Td>
            <Td className="whitespace-nowrap text-ink">{r.reason}</Td>
            <Td className="max-w-[240px] text-ink-soft">{r.detail ? truncate(r.detail, 60) : '—'}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{formatDate(r.createdAt, true)}</Td>
            <Td>
              <StatusBadge status={r.status} />
              {r.handledAt && (
                <p className="mt-1 whitespace-nowrap text-[11px] text-ink-faint">{formatDate(r.handledAt, true)}</p>
              )}
            </Td>
            <Td>
              {r.status === 'PENDING' ? (
                <ReportActions reportId={r.id} />
              ) : (
                <p className="max-w-[180px] text-xs text-ink-faint">{r.handleNote ? `备注：${r.handleNote}` : '—'}</p>
              )}
            </Td>
          </tr>
        ))}
        {reports.length === 0 && (
          <tr>
            <td colSpan={7} className="px-4 py-6 text-center text-ink-faint">
              暂无举报
            </td>
          </tr>
        )}
      </DataTable>

      <PagerInfo page={page} total={total} perPage={PER_PAGE} />
      <div className="mt-3 flex items-center gap-2">
        {page > 1 ? (
          <Link href={pageHref(page - 1)} className="page-btn">
            上一页
          </Link>
        ) : (
          <span className="page-btn opacity-40">上一页</span>
        )}
        {page < totalPages ? (
          <Link href={pageHref(page + 1)} className="page-btn">
            下一页
          </Link>
        ) : (
          <span className="page-btn opacity-40">下一页</span>
        )}
      </div>
    </div>
  );
}
