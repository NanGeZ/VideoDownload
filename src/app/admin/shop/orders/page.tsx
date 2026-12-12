import Link from 'next/link';
import { db } from '@/lib/db';
import { formatPrice, formatDate } from '@/lib/utils';
import {
  AdminHeader,
  DataTable,
  PagerInfo,
  SearchBar,
  StatusBadge,
  Tabs,
  Td,
} from '@/components/admin/ui';
import { updateOrderStatusAction } from '@/lib/actions/admin-shop';

export const dynamic = 'force-dynamic';

const STATUS_TABS = [
  { key: '', label: '全部' },
  { key: 'PENDING', label: '待确认' },
  { key: 'CONFIRMED', label: '已确认' },
  { key: 'SHIPPED', label: '已发货' },
  { key: 'COMPLETED', label: '已完成' },
  { key: 'CANCELLED', label: '已取消' },
  { key: 'AFTER_SALE', label: '售后中' },
];

const STATUS_LABELS: Record<string, string> = {
  PENDING: '待确认',
  CONFIRMED: '已确认',
  SHIPPED: '已发货',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  AFTER_SALE: '售后中',
};

const PER_PAGE = 20;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; page?: string };
}) {
  const q = (searchParams.q ?? '').trim();
  const status = (searchParams.status ?? '').trim();
  const page = Math.max(1, Number(searchParams.page) || 1);

  const where = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { orderNo: { contains: q } },
            { contactName: { contains: q } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };

  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        user: { select: { nickname: true } },
        _count: { select: { items: true } },
      },
    }),
  ]);

  const buildQuery = (nextPage: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (nextPage > 1) params.set('page', String(nextPage));
    const qs = params.toString();
    return `/admin/shop/orders${qs ? `?${qs}` : ''}`;
  };

  return (
    <div>
      <AdminHeader title="订单管理" description="查看与流转订单状态：待确认 → 已确认 → 已发货 → 已完成" />

      <Tabs
        tabs={STATUS_TABS.map((t) => ({
          label: t.label,
          href: `/admin/shop/orders${t.key ? `?status=${t.key}` : ''}`,
        }))}
        active={`/admin/shop/orders${status ? `?status=${status}` : ''}`}
      />

      <div className="mb-5">
        <SearchBar action="/admin/shop/orders" placeholder="搜索订单号 / 收货人 / 电话…" defaultValue={q} />
      </div>

      <DataTable head={['订单号', '用户', '金额', '状态', '来源', '下单时间', '操作']}>
        {orders.map((o) => (
          <tr key={o.id}>
            <Td>
              <p className="font-medium text-forest">{o.orderNo}</p>
              <p className="text-xs text-ink-faint">{o._count.items} 件商品</p>
            </Td>
            <Td>
              <p>{o.user.nickname}</p>
              <p className="text-xs text-ink-faint">{o.contactName} · {o.phone}</p>
            </Td>
            <Td className="whitespace-nowrap">{formatPrice(o.totalAmount)}</Td>
            <Td>
              <StatusBadge status={o.status} />
            </Td>
            <Td>{o.source}</Td>
            <Td className="whitespace-nowrap text-xs text-ink-soft">{formatDate(o.createdAt, true)}</Td>
            <Td>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link href={`/admin/shop/orders/${o.id}`} className="btn-ghost btn-sm">
                  详情
                </Link>
                <form action={updateOrderStatusAction.bind(null, o.id)} className="flex items-center gap-1">
                  <select name="status" defaultValue={o.status} className="input max-w-[110px] px-2 py-1.5 text-xs">
                    {STATUS_TABS.filter((t) => t.key).map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="btn-ghost btn-sm">
                    更新
                  </button>
                </form>
              </div>
            </Td>
          </tr>
        ))}
        {orders.length === 0 && (
          <tr>
            <td colSpan={7} className="px-4 py-6 text-center text-ink-faint">
              暂无符合条件的订单
            </td>
          </tr>
        )}
      </DataTable>

      <div className="mt-4 flex items-center justify-between">
        <PagerInfo page={page} total={total} perPage={PER_PAGE} />
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={buildQuery(page - 1)} className="page-btn">
              上一页
            </Link>
          )}
          {page * PER_PAGE < total && (
            <Link href={buildQuery(page + 1)} className="page-btn">
              下一页
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
