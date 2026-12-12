import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { formatPrice, formatDate } from '@/lib/utils';
import {
  AdminHeader,
  DataTable,
  Panel,
  StatusBadge,
  Td,
} from '@/components/admin/ui';
import { updateOrderStatusAction } from '@/lib/actions/admin-shop';

export const dynamic = 'force-dynamic';

const STATUS_OPTIONS = [
  { key: 'PENDING', label: '待确认' },
  { key: 'CONFIRMED', label: '已确认' },
  { key: 'SHIPPED', label: '已发货' },
  { key: 'COMPLETED', label: '已完成' },
  { key: 'CANCELLED', label: '已取消' },
  { key: 'AFTER_SALE', label: '售后中' },
];

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: '未支付',
  PAID: '已支付',
};

export default async function AdminOrderDetailPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();

  const order = await db.order.findUnique({
    where: { id },
    include: {
      user: { select: { nickname: true, phone: true, email: true } },
      items: {
        include: {
          product: { select: { id: true, slug: true, name: true } },
          sku: { select: { name: true, spec: true } },
        },
      },
    },
  });

  if (!order) notFound();

  return (
    <div>
      <AdminHeader
        title={`订单详情：${order.orderNo}`}
        description={formatDate(order.createdAt, true)}
        actions={
          <Link href="/admin/shop/orders" className="btn-ghost btn-sm">
            返回订单列表
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-forest">订单信息</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-faint">订单号</dt>
              <dd className="mt-0.5 font-medium text-forest">{order.orderNo}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">订单状态</dt>
              <dd className="mt-0.5">
                <StatusBadge status={order.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">支付状态</dt>
              <dd className="mt-0.5">{PAYMENT_LABELS[order.paymentStatus] || order.paymentStatus}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">来源渠道</dt>
              <dd className="mt-0.5">{order.source}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">下单时间</dt>
              <dd className="mt-0.5">{formatDate(order.createdAt, true)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">下单用户</dt>
              <dd className="mt-0.5">{order.user.nickname}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">收货人</dt>
              <dd className="mt-0.5">{order.contactName}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">联系电话</dt>
              <dd className="mt-0.5">{order.phone}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">收货地址</dt>
              <dd className="mt-0.5">{order.address || '—'}</dd>
            </div>
            <div className="col-span-2 md:col-span-3">
              <dt className="text-xs text-ink-faint">买家备注</dt>
              <dd className="mt-0.5">{order.remark || '—'}</dd>
            </div>
          </dl>
        </Panel>

        <Panel>
          <h2 className="mb-4 text-base font-semibold text-forest">状态流转</h2>
          <form action={updateOrderStatusAction.bind(null, order.id)} className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-forest">更新为</span>
              <select name="status" defaultValue={order.status} className="input">
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}（{o.key}）
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn-primary btn-sm">
              保存状态
            </button>
            <p className="text-xs text-ink-faint">
              取消「待确认」订单时会自动恢复对应规格的库存
            </p>
          </form>
        </Panel>
      </div>

      <div className="mt-5">
        <DataTable head={['商品', '规格', '单价', '数量', '小计']}>
          {order.items.map((item) => (
            <tr key={item.id}>
              <Td>
                <Link href={`/admin/shop/products/${item.product.id}`} className="link-grow text-forest">
                  {item.productName}
                </Link>
                <p className="text-xs text-ink-faint">/{item.product.slug}</p>
              </Td>
              <Td>
                <p>{item.skuName}</p>
                {item.sku?.spec && <p className="text-xs text-ink-faint">{item.sku.spec}</p>}
              </Td>
              <Td className="whitespace-nowrap">{formatPrice(item.price)}</Td>
              <Td>× {item.quantity}</Td>
              <Td className="whitespace-nowrap font-medium">{formatPrice(item.subtotal)}</Td>
            </tr>
          ))}
          <tr>
            <td colSpan={4} className="px-4 py-3 text-right text-sm text-ink-soft">
              合计
            </td>
            <td className="px-4 py-3 font-semibold text-maple">{formatPrice(order.totalAmount)}</td>
          </tr>
        </DataTable>
      </div>
    </div>
  );
}
