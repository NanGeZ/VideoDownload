import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { formatDate, formatPrice } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';
import { CancelOrderButton } from '@/components/shop/CancelOrderButton';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata({
    title: '我的订单',
    description: '查看订单状态、商品明细与物流安排，支持取消待确认订单。',
    path: '/orders',
    noIndex: true,
  });
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  PENDING: { label: '待确认', className: 'badge-warn' },
  CONFIRMED: { label: '已确认', className: 'badge-forest' },
  SHIPPED: { label: '已发货', className: 'badge-gold' },
  COMPLETED: { label: '已完成', className: 'badge-forest' },
  CANCELLED: { label: '已取消', className: 'badge-neutral' },
  AFTER_SALE: { label: '售后中', className: 'badge-maple' },
};

const SOURCE_LABEL: Record<string, string> = {
  WEB: '官网',
  DOUYIN: '抖音',
  OTHER: '其他',
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: { created?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=/orders');

  const orders = await db.order.findMany({
    where: { userId: user.id },
    include: { items: { include: { product: { select: { slug: true } } } } },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="container-site py-10">
      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: '我的订单' }]} />

      <SectionHeader
        className="mt-6"
        kicker="My Orders"
        title="我的订单"
        description="客服会与您确认苗情与发货安排，可随时查看订单状态。"
        more="/shop"
        moreLabel="继续选购"
      />

      {searchParams.created === '1' && (
        <div className="mb-8 flex items-center gap-3 rounded-lg border border-forest-moss/30 bg-forest-mist px-5 py-4">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-forest-moss" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M8 12.5l2.5 2.5L16 9.5" />
          </svg>
          <p className="text-sm text-forest">订单提交成功，客服将与您确认。请保持电话畅通，也可扫码添加客服微信沟通。</p>
        </div>
      )}

      {orders.length > 0 ? (
        <div className="space-y-6">
          {orders.map((order) => {
            const meta = STATUS_META[order.status] ?? STATUS_META.PENDING;
            return (
              <div key={order.id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-line bg-forest-mist/30 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
                    <span>
                      订单号：<span className="font-medium text-forest">{order.orderNo}</span>
                    </span>
                    <span>{formatDate(order.createdAt, true)}</span>
                    <span>来源：{SOURCE_LABEL[order.source] || order.source}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={meta.className}>{meta.label}</span>
                    {order.status === 'PENDING' && <CancelOrderButton orderId={order.id} />}
                  </div>
                </div>

                <ul className="divide-y divide-warm-line/70">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3.5 px-5 py-3.5">
                      <Link
                        href={`/product/${item.product.slug}`}
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-warm-line bg-forest-mist"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.coverUrl || '/images/placeholder-plant.svg'}
                          alt={item.productName}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link href={`/product/${item.product.slug}`} className="line-clamp-1 text-sm font-medium text-forest hover:text-maple">
                          {item.productName}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-faint">{item.skuName}</p>
                      </div>
                      <div className="shrink-0 text-right text-sm">
                        <p className="text-ink-soft">{formatPrice(item.price)} × {item.quantity}</p>
                        <p className="mt-0.5 font-medium text-maple">{formatPrice(item.subtotal)}</p>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-warm-line px-5 py-3.5">
                  <p className="text-xs text-ink-faint">
                    收货人：{order.contactName} · {order.phone}
                    {order.remark ? ` · 备注：${order.remark}` : ''}
                  </p>
                  <p className="text-sm text-ink-soft">
                    合计：
                    <span className="ml-1 text-lg font-semibold text-maple">{formatPrice(order.totalAmount)}</span>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="还没有订单"
          description="去商城挑选心仪的枫树苗，下单后可在这里跟踪订单状态。"
          action={<Link href="/shop" className="btn-primary">去逛商城</Link>}
        />
      )}
    </div>
  );
}
