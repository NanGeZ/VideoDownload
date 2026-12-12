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
import { CartLineActions } from '@/components/shop/CartLineActions';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata({
    title: '购物车',
    description: '查看已加入购物车的枫树苗木与园艺商品，确认数量后即可结算下单。',
    path: '/cart',
  });
}

export default async function CartPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=/cart');

  const items = await db.cartItem.findMany({
    where: { userId: user.id },
    include: { sku: { include: { product: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const total = items.reduce((sum, item) => sum + item.sku.price * item.quantity, 0);

  return (
    <div className="container-site py-10">
      <Breadcrumbs items={[{ name: '首页', href: '/' }, { name: '购物车' }]} />

      <SectionHeader
        className="mt-6"
        kicker="Shopping Cart"
        title="购物车"
        description="确认规格与数量后提交订单，客服会与您联系确认发货安排。"
        more="/shop"
        moreLabel="继续选购"
      />

      {items.length > 0 ? (
        <>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-warm-line bg-forest-mist/40 text-left text-xs text-ink-soft">
                  <th className="px-4 py-3 font-medium">商品</th>
                  <th className="px-4 py-3 font-medium">单价</th>
                  <th className="px-4 py-3 font-medium">数量</th>
                  <th className="px-4 py-3 font-medium">小计</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-warm-line/70 last:border-b-0">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3.5">
                        <Link
                          href={`/product/${item.sku.product.slug}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-warm-line bg-forest-mist"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.sku.product.coverUrl || '/images/placeholder-plant.svg'}
                            alt={item.sku.product.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/product/${item.sku.product.slug}`}
                            className="line-clamp-1 font-medium text-forest hover:text-maple"
                          >
                            {item.sku.product.name}
                          </Link>
                          <p className="mt-1 text-xs text-ink-faint">
                            {item.sku.name}
                            {item.sku.spec ? ` · ${item.sku.spec}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-ink-soft">{formatPrice(item.sku.price)}</td>
                    <td className="px-4 py-4">
                      <CartLineActions cartItemId={item.id} quantity={item.quantity} />
                    </td>
                    <td className="px-4 py-4 font-medium text-maple">
                      {formatPrice(item.sku.price * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-warm-line bg-cream-paper p-6">
            <p className="text-sm text-ink-soft">
              共 {items.reduce((sum, item) => sum + item.quantity, 0)} 件商品
            </p>
            <div className="flex items-center gap-6">
              <p className="text-sm text-ink-soft">
                合计：
                <span className="ml-1 text-2xl font-semibold text-maple">{formatPrice(total)}</span>
              </p>
              <Link href="/checkout?mode=cart" className="btn-maple">去结算</Link>
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          title="购物车还是空的"
          description="去商城挑一棵心仪的枫树苗吧，组培苗品种纯正、规格齐全。"
          action={<Link href="/shop" className="btn-primary">去逛商城</Link>}
        />
      )}
    </div>
  );
}
