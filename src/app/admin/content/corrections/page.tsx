import Link from 'next/link';
import { db } from '@/lib/db';
import { formatDate, truncate } from '@/lib/utils';
import { AdminHeader, DataTable, StatusBadge, Tabs, Td } from '@/components/admin/ui';
import { CorrectionActions } from './CorrectionActions';

export const dynamic = 'force-dynamic';

const BASE = '/admin/content/corrections';

export default async function AdminCorrectionsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const status = Array.isArray(searchParams.status) ? searchParams.status[0] : (searchParams.status ?? '');

  const corrections = await db.speciesCorrection.findMany({
    where: status ? { status } : {},
    include: {
      user: { select: { nickname: true } },
      species: { select: { id: true, nameZh: true, slug: true } },
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
  });

  const tabHref = (s?: string) => (s ? `${BASE}?status=${s}` : BASE);

  return (
    <div>
      <AdminHeader title="纠错审核" description="用户对品种资料的纠错申请处理" />

      <Tabs
        active={tabHref(status || undefined)}
        tabs={[
          { label: '全部', href: tabHref() },
          { label: '待处理', href: tabHref('PENDING') },
          { label: '已通过', href: tabHref('ACCEPTED') },
          { label: '已驳回', href: tabHref('REJECTED') },
        ]}
      />

      <DataTable head={['品种', '用户', '纠错内容', '提交时间', '状态', '处理']}>
        {corrections.map((c) => (
          <tr key={c.id}>
            <Td className="whitespace-nowrap">
              <Link href={`/admin/content/species/${c.species.id}`} className="link-grow">
                {c.species.nameZh}
              </Link>
            </Td>
            <Td className="whitespace-nowrap text-ink-soft">{c.user.nickname}</Td>
            <Td className="max-w-[320px] text-ink">{truncate(c.content, 80)}</Td>
            <Td className="whitespace-nowrap text-ink-soft">{formatDate(c.createdAt, true)}</Td>
            <Td>
              <StatusBadge status={c.status} />
              {c.handledAt && (
                <p className="mt-1 whitespace-nowrap text-[11px] text-ink-faint">
                  {formatDate(c.handledAt, true)}
                </p>
              )}
            </Td>
            <Td>
              {c.status === 'PENDING' ? (
                <CorrectionActions correctionId={c.id} />
              ) : (
                <p className="max-w-[180px] text-xs text-ink-faint">{c.adminNote ? `备注：${c.adminNote}` : '—'}</p>
              )}
            </Td>
          </tr>
        ))}
        {corrections.length === 0 && (
          <tr>
            <td colSpan={6} className="px-4 py-6 text-center text-ink-faint">
              暂无纠错申请
            </td>
          </tr>
        )}
      </DataTable>
    </div>
  );
}
