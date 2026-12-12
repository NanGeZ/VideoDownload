'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { recordEvent } from '@/lib/analytics';
import type { ActionState } from './auth';

const MAX_QTY = 99;

function normalizePath(path: string) {
  return (path || '/').split('?')[0] || '/';
}

/** 加入购物车（同一 SKU 数量累加，上限 99） */
export async function addToCartAction(skuId: number, quantity: number, path: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录后再加入购物车' };

  const qty = Math.floor(Number(quantity));
  if (!skuId || !Number.isFinite(qty) || qty < 1 || qty > MAX_QTY) {
    return { ok: false, error: `数量需在 1-${MAX_QTY} 之间` };
  }

  const limit = rateLimit(`cart:${user.id}`, 20, 60_000);
  if (!limit.ok) return { ok: false, error: '操作过于频繁，请稍后再试' };

  const sku = await db.productSku.findUnique({
    where: { id: skuId },
    include: { product: true },
  });
  if (!sku || sku.status !== 'ACTIVE' || sku.product.status !== 'ON_SALE') {
    return { ok: false, error: '商品不存在或已下架' };
  }

  const existing = await db.cartItem.findUnique({
    where: { userId_skuId: { userId: user.id, skuId } },
  });
  const nextQty = Math.min(existing ? existing.quantity + qty : qty, MAX_QTY);
  if (sku.stock < nextQty) {
    return { ok: false, error: sku.stock <= 0 ? '该规格暂时缺货' : `库存不足，当前仅剩 ${sku.stock} 件` };
  }

  await db.cartItem.upsert({
    where: { userId_skuId: { userId: user.id, skuId } },
    update: { quantity: nextQty },
    create: { userId: user.id, skuId, quantity: nextQty },
  });

  await recordEvent('PRODUCT_CLICK', {
    userId: user.id,
    targetType: 'product',
    targetId: sku.product.id,
    path: normalizePath(path),
  });

  revalidatePath(normalizePath(path));
  revalidatePath('/cart');
  return { ok: true, success: '已加入购物车' };
}

/** 表单版加购/立即购买（渐进增强：无 JavaScript 环境也可完整下单） */
export async function addToCartFormAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const skuId = Number(formData.get('skuId'));
  const quantity = Number(formData.get('quantity') || 1);
  const path = String(formData.get('path') || '/');
  const intent = String(formData.get('intent') || 'cart');

  const res = await addToCartAction(skuId, quantity, path);
  if (!res.ok) return res;
  if (intent === 'buy') {
    redirect(`/checkout?skuId=${skuId}&qty=${Math.floor(Number(quantity)) || 1}`);
  }
  return res;
}

/** 更新购物车项数量（仅本人，1-99，校验库存） */
export async function updateCartItemAction(cartItemId: number, quantity: number): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };

  const qty = Math.floor(Number(quantity));
  if (!Number.isFinite(qty) || qty < 1 || qty > MAX_QTY) {
    return { ok: false, error: `数量需在 1-${MAX_QTY} 之间` };
  }

  const item = await db.cartItem.findUnique({
    where: { id: cartItemId },
    include: { sku: true },
  });
  if (!item || item.userId !== user.id) return { ok: false, error: '购物车项不存在' };
  if (item.sku.stock < qty) {
    return { ok: false, error: item.sku.stock <= 0 ? '该规格暂时缺货' : `库存不足，当前仅剩 ${item.sku.stock} 件` };
  }

  await db.cartItem.update({ where: { id: cartItemId }, data: { quantity: qty } });
  revalidatePath('/cart');
  return { ok: true, success: '数量已更新' };
}

/** 删除购物车项（仅本人） */
export async function removeCartItemAction(cartItemId: number): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };

  await db.cartItem.deleteMany({ where: { id: cartItemId, userId: user.id } });
  revalidatePath('/cart');
  return { ok: true, success: '已从购物车移除' };
}

interface OrderLine {
  skuId: number;
  productId: number;
  productName: string;
  skuName: string;
  coverUrl: string | null;
  price: number;
  quantity: number;
}

/** 提交订单（购物车下单 / 立即购买），事务内扣库存、记销量，成功后跳转订单页 */
export async function createOrderAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录后再提交订单' };

  const contactName = String(formData.get('contactName') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const address = String(formData.get('address') ?? '').trim();
  const remark = String(formData.get('remark') ?? '').trim();
  const source = String(formData.get('source') ?? '').trim() || 'WEB';
  const mode = String(formData.get('mode') ?? 'cart');

  if (!contactName || contactName.length > 50) return { ok: false, error: '请填写收货人姓名（50 字以内）' };
  if (!/^1\d{10}$/.test(phone)) return { ok: false, error: '手机号格式不正确' };
  if (address.length < 5 || address.length > 200) return { ok: false, error: '请填写详细收货地址（5-200 字）' };
  if (remark.length > 500) return { ok: false, error: '备注不能超过 500 字' };

  const limit = rateLimit(`order:${user.id}`, 5, 60_000);
  if (!limit.ok) return { ok: false, error: '提交过于频繁，请稍后再试' };

  // 组装订单行：立即购买取单 SKU，购物车模式取全部购物车项
  let lines: OrderLine[] = [];
  if (mode === 'buynow') {
    const skuId = Number(formData.get('skuId'));
    const quantity = Math.floor(Number(formData.get('quantity')));
    if (!skuId || !Number.isFinite(quantity) || quantity < 1 || quantity > MAX_QTY) {
      return { ok: false, error: `数量需在 1-${MAX_QTY} 之间` };
    }
    const sku = await db.productSku.findUnique({ where: { id: skuId }, include: { product: true } });
    if (!sku || sku.status !== 'ACTIVE' || sku.product.status !== 'ON_SALE') {
      return { ok: false, error: '商品不存在或已下架' };
    }
    if (sku.stock < quantity) {
      return { ok: false, error: sku.stock <= 0 ? '该规格暂时缺货' : `「${sku.name}」库存不足，当前仅剩 ${sku.stock} 件` };
    }
    lines = [{
      skuId: sku.id,
      productId: sku.product.id,
      productName: sku.product.name,
      skuName: sku.name,
      coverUrl: sku.product.coverUrl,
      price: sku.price,
      quantity,
    }];
  } else {
    const cartItems = await db.cartItem.findMany({
      where: { userId: user.id },
      include: { sku: { include: { product: true } } },
      orderBy: { createdAt: 'asc' },
    });
    if (cartItems.length === 0) return { ok: false, error: '购物车为空，请先添加商品' };
    for (const item of cartItems) {
      if (item.sku.status !== 'ACTIVE' || item.sku.product.status !== 'ON_SALE') {
        return { ok: false, error: `「${item.sku.product.name}」已下架，请先移出购物车` };
      }
      if (item.sku.stock < item.quantity) {
        return {
          ok: false,
          error: `「${item.sku.product.name} - ${item.sku.name}」库存不足（剩 ${item.sku.stock} 件），请调整数量`,
        };
      }
    }
    lines = cartItems.map((item) => ({
      skuId: item.skuId,
      productId: item.sku.product.id,
      productName: item.sku.product.name,
      skuName: item.sku.name,
      coverUrl: item.sku.product.coverUrl,
      price: item.sku.price,
      quantity: item.quantity,
    }));
  }

  const totalAmount = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const orderNo = `FY${ymd}${Math.floor(100000 + Math.random() * 900000)}`;

  let orderId = 0;
  try {
    const order = await db.$transaction(async (tx) => {
      // 事务内二次校验库存，防止并发超卖
      for (const line of lines) {
        const sku = await tx.productSku.findUnique({ where: { id: line.skuId } });
        if (!sku || sku.status !== 'ACTIVE' || sku.stock < line.quantity) {
          throw new Error(`「${line.productName} - ${line.skuName}」库存不足，请调整后重新提交`);
        }
      }
      const created = await tx.order.create({
        data: {
          orderNo,
          userId: user.id,
          totalAmount,
          contactName,
          phone,
          address,
          remark: remark || null,
          source,
        },
      });
      await tx.orderItem.createMany({
        data: lines.map((l) => ({
          orderId: created.id,
          productId: l.productId,
          skuId: l.skuId,
          productName: l.productName,
          skuName: l.skuName,
          coverUrl: l.coverUrl,
          price: l.price,
          quantity: l.quantity,
          subtotal: l.price * l.quantity,
        })),
      });
      for (const l of lines) {
        await tx.productSku.update({
          where: { id: l.skuId },
          data: { stock: { decrement: l.quantity }, salesCount: { increment: l.quantity } },
        });
        await tx.product.update({
          where: { id: l.productId },
          data: { salesCount: { increment: l.quantity } },
        });
      }
      return created;
    });
    orderId = order.id;
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '下单失败，请稍后再试' };
  }

  // 清空已购购物车项
  await db.cartItem.deleteMany({
    where: { userId: user.id, skuId: { in: lines.map((l) => l.skuId) } },
  });

  await recordEvent('ORDER_CREATE', {
    userId: user.id,
    targetType: 'order',
    targetId: orderId,
    path: '/checkout',
    source,
  });

  revalidatePath('/cart');
  revalidatePath('/orders');
  redirect('/orders?created=1');
}

/** 取消订单（仅本人、待确认状态），恢复库存 */
export async function cancelOrderAction(orderId: number): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order || order.userId !== user.id) return { ok: false, error: '订单不存在' };
  if (order.status !== 'PENDING') return { ok: false, error: '当前订单状态不可取消' };

  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED' } });
    for (const item of order.items) {
      await tx.productSku.update({
        where: { id: item.skuId },
        data: { stock: { increment: item.quantity } },
      });
    }
  });

  revalidatePath('/orders');
  return { ok: true, success: '订单已取消，库存已恢复' };
}
