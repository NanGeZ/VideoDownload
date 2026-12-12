import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { formatPrice } from '@/lib/utils';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Breadcrumbs } from '@/components/shop/Breadcrumbs';
import { CheckoutForm } from '@/components/shop/CheckoutForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata({
    title: '确认订单',
    description: '填写收货信息提交订单，客服确认后安排苗木发货。',
    path: '/checkout',
    noIndex: true,
  });
}

interface CheckoutLine {
  key: string;
  productName: string;
  skuName: string;
  spec: string | null;
  coverUrl: string | null;
  price: number;
  quantity: number;
  slug: string;
  stock: number;
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: { mode?: string; skuId?: string; qty?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=/checkout');

  const isBuyNow = searchParams.skuId != null && searchParams.skuId !== '';
  let lines: CheckoutLine[] = [];

  if (isBuyNow) {
    const skuId = Number(searchParams.skuId);
    const qty = Math.min(99, Math.max(1, Number(searchParams.qty) || 1));
    const sku = await db.productSku.findUnique({
      where: { id: skuId },
      include: { product: true },
    });
    if (sku && sku.status === 'ACTIVE' && sku.product.status === 'ON_SALE') {
      lines = [{
        key: `sku-${sku.id}`,
        productName: sku.product.name,
        skuName: sku.name,
        spec: sku.spec,
        coverUrl: sku.product.coverUrl,
        price: sku.price,
        quantity: qty,
        slug: sku.product.slug,
        stock: sku.stock,
      }];
    }
  } else {
    const cartItems = await db.cartItem.findMany({
      where: { userId: user.id },
      include: { sku: { include: { product: true } } },
      orderBy: { createdAt: 'asc' },
    });
    lines = cartItems
      .filter((item) => item.sku.status === 'ACTIVE' && item.sku.product.status === 'ON_SALE')
      .map((item) => ({
        key: `cart-${item.id}`,
        productName: item.sku.product.name,
        skuName: item.sku.name,
        spec: item.sku.spec,
        coverUrl: item.sku.product.coverUrl,
        price: item.sku.price,
        quantity: item.quantity,
        slug: item.sku.product.slug,
        stock: item.sku.stock,
      }));
  }

  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);

  return (
    <div className="container-site py-10">
      <Breadcrumbs
        items={[
          { name: '首页', href: '/' },
          ...(isBuyNow ? [] : [{ name: '购物车', href: '/cart' }]),
          { name: '确认订单' },
        ]}
      />

      <SectionHeader
        className="mt-6"
        kicker="Checkout"
        title="确认订单"
        description="请核对商品与收货信息，提交后客服将与您确认苗情与发货安排。"
      />

      {lines.length === 0 ? (
        <EmptyState
          title="没有可结算的商品"
          description={isBuyNow ? '该商品不存在或已下架，请返回商城重新选择。' : '购物车为空，先去挑选商品吧。'}
          action={<Link href="/shop" className="btn-primary">去逛商城</Link>}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-start">
          {/* 收货信息 */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-forest">收货信息</h2>
            <div className="mt-5">
              <CheckoutForm
                mode={isBuyNow ? 'buynow' : 'cart'}
                skuId={isBuyNow ? Number(searchParams.skuId) : undefined}
                quantity={isBuyNow ? Math.min(99, Math.max(1, Number(searchParams.qty) || 1)) : undefined}
              />
            </div>
          </div>

          {/* 商品清单（不可修改） */}
          <div>
            <div className="card overflow-hidden">
              <h2 className="border-b border-warm-line bg-forest-mist/40 px-5 py-3.5 text-sm font-medium text-forest">
                商品清单
              </h2>
              <ul className="divide-y divide-warm-line/70">
                {lines.map((line) => (
                  <li key={line.key} className="flex gap-3.5 px-5 py-4">
                    <Link
                      href={`/product/${line.slug}`}
                      className="h-16 w-16 shrink-0 overflow-hidden rounded-md border border-warm-line bg-forest-mist"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={line.coverUrl || '/images/placeholder-plant.svg'}
                        alt={line.productName}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-medium text-forest">{line.productName}</p>
                      <p className="mt-1 text-xs text-ink-faint">
                        {line.skuName}
                        {line.spec ? ` · ${line.spec}` : ''}
                      </p>
                      {line.stock < line.quantity && (
                        <p className="mt-1 text-xs text-maple">
                          库存不足（剩 {line.stock} 件），提交前请回购物车调整
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right text-sm">
                      <p className="text-ink-soft">{formatPrice(line.price)} × {line.quantity}</p>
                      <p className="mt-1 font-medium text-maple">{formatPrice(line.price * line.quantity)}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-warm-line px-5 py-4">
                <span className="text-sm text-ink-soft">应付合计</span>
                <span className="text-xl font-semibold text-maple">{formatPrice(total)}</span>
              </div>
            </div>

            {/* 下单须知 */}
            <div className="card mt-6 p-6">
              <h2 className="text-sm font-semibold text-forest">下单须知</h2>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-ink-soft">
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" />
                  苗木为活体商品，下单后客服会与您确认苗情与发货时间，通常 48 小时内安排发货。
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" />
                  带土保湿包装发货；新疆、西藏等偏远地区运费另议，下单前可先咨询客服。
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" />
                  签收后 48 小时内开箱验货并拍照留存，运输损伤按售后政策处理。
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
