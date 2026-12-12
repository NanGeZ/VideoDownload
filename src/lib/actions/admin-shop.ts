'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { getCurrentUser, getClientIp, type SessionUser } from '@/lib/auth';
import { canAccessModule, type AdminModule } from '@/lib/permissions';
import { setSetting } from '@/lib/settings';
import type { ActionState } from '@/lib/actions/auth';

/** 写入操作日志（统一格式） */
async function writeLog(
  user: SessionUser,
  action: string,
  targetType: string,
  targetId: number | null,
  detail?: string,
) {
  await db.operationLog.create({
    data: {
      userId: user.id,
      action,
      targetType,
      targetId,
      detail: detail ?? null,
      ip: getClientIp(),
    },
  });
}

function str(value: FormDataEntryValue | null) {
  return String(value ?? '').trim();
}

function strOrNull(value: FormDataEntryValue | null) {
  const v = str(value);
  return v || null;
}

function intOf(value: FormDataEntryValue | null, fallback = 0) {
  const n = Number(str(value));
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

// ========================= 商品 =========================

interface SkuPayload {
  id?: number;
  name: string;
  spec: string | null;
  price: number;
  originalPrice: number | null;
  stock: number;
  sortOrder: number;
  status: string;
}

/** 保存商品（含 SKU 与详情图），成功后跳回商品列表 */
export async function saveProductAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录' };
  if (!canAccessModule(user, 'shop')) return { error: '无权进行商品管理' };

  const idRaw = str(formData.get('id'));
  const id = idRaw ? intOf(formData.get('id'), 0) || null : null;

  const name = str(formData.get('name'));
  const slug = str(formData.get('slug'));
  if (!name) return { error: '请填写商品名称' };
  if (!slug) return { error: '请填写商品 slug（URL 标识）' };

  const status = str(formData.get('status')) || 'DRAFT';
  if (!['DRAFT', 'ON_SALE', 'OFF_SALE'].includes(status)) return { error: '商品状态不合法' };

  const slugTaken = await db.product.findFirst({
    where: { slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (slugTaken) return { error: '该 slug 已被其他商品占用' };

  const categoryId = intOf(formData.get('categoryId'), 0) || null;
  if (categoryId) {
    const category = await db.category.findFirst({
      where: { id: categoryId, type: 'shop' },
      select: { id: true },
    });
    if (!category) return { error: '请选择有效的商品分类' };
  }
  const speciesId = intOf(formData.get('speciesId'), 0) || null;

  // ---- SKU ----
  let rawSkus: unknown;
  try {
    rawSkus = JSON.parse(str(formData.get('skus')) || '[]');
  } catch {
    return { error: '规格（SKU）数据格式错误' };
  }
  if (!Array.isArray(rawSkus)) return { error: '规格（SKU）数据格式错误' };

  const skus: SkuPayload[] = [];
  for (const item of rawSkus as Array<Record<string, unknown>>) {
    const skuName = String(item?.name ?? '').trim();
    if (!skuName) continue;
    const price = Number(item?.price);
    const originalPriceRaw = item?.originalPrice;
    const originalPrice = originalPriceRaw === null || originalPriceRaw === undefined || originalPriceRaw === ''
      ? null
      : Number(originalPriceRaw);
    const stock = Number(item?.stock ?? 0);
    const sortOrder = Number(item?.sortOrder ?? 0);
    const skuStatus = String(item?.status ?? 'ACTIVE') === 'HIDDEN' ? 'HIDDEN' : 'ACTIVE';
    if (!Number.isFinite(price) || price < 0) return { error: `规格「${skuName}」的售价不合法` };
    if (originalPrice !== null && (!Number.isFinite(originalPrice) || originalPrice < 0)) {
      return { error: `规格「${skuName}」的原价不合法` };
    }
    if (!Number.isFinite(stock) || stock < 0) return { error: `规格「${skuName}」的库存不合法` };
    const skuId = Number(item?.id ?? 0) || undefined;
    skus.push({
      id: skuId,
      name: skuName,
      spec: String(item?.spec ?? '').trim() || null,
      price,
      originalPrice,
      stock: Math.trunc(stock),
      sortOrder: Number.isFinite(sortOrder) ? Math.trunc(sortOrder) : 0,
      status: skuStatus,
    });
  }

  // ---- 详情图 ----
  const images = formData
    .getAll('images[]')
    .map((v) => String(v ?? '').trim())
    .filter(Boolean);

  // 最低售价 / 对应原价
  let priceFrom: number | null = null;
  let originalPriceFrom: number | null = null;
  for (const s of skus) {
    if (priceFrom === null || s.price < priceFrom) {
      priceFrom = s.price;
      originalPriceFrom = s.originalPrice;
    }
  }

  const data = {
    name,
    slug,
    subtitle: strOrNull(formData.get('subtitle')),
    categoryId,
    speciesId,
    description: strOrNull(formData.get('description')),
    coverUrl: strOrNull(formData.get('coverUrl')),
    videoUrl: strOrNull(formData.get('videoUrl')),
    shippingNote: strOrNull(formData.get('shippingNote')),
    afterSaleNote: strOrNull(formData.get('afterSaleNote')),
    plantingAdvice: strOrNull(formData.get('plantingAdvice')),
    skuLabel: str(formData.get('skuLabel')) || '规格',
    status,
    isRecommended: str(formData.get('isRecommended')) === 'true',
    priceFrom,
    originalPriceFrom,
    seoTitle: strOrNull(formData.get('seoTitle')),
    seoDescription: strOrNull(formData.get('seoDescription')),
    seoKeywords: strOrNull(formData.get('seoKeywords')),
    canonical: strOrNull(formData.get('canonical')),
    robots: strOrNull(formData.get('robots')),
  };

  let productId = id;
  if (id) {
    const exists = await db.product.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return { error: '商品不存在或已被删除' };
  }

  await db.$transaction(async (tx) => {
    const pid = productId;
    if (pid) {
      await tx.product.update({ where: { id: pid }, data });
      const existingSkus = await tx.productSku.findMany({
        where: { productId: pid },
        select: { id: true },
      });
      const existingIds = existingSkus.map((s) => s.id);
      const keepIds = skus.filter((s) => s.id && existingIds.includes(s.id)).map((s) => s.id as number);
      await tx.productSku.deleteMany({ where: { productId: pid, id: { notIn: keepIds } } });
      for (const s of skus) {
        const skuData = {
          name: s.name,
          spec: s.spec,
          price: s.price,
          originalPrice: s.originalPrice,
          stock: s.stock,
          sortOrder: s.sortOrder,
          status: s.status,
        };
        if (s.id && existingIds.includes(s.id)) {
          await tx.productSku.update({ where: { id: s.id }, data: skuData });
        } else {
          await tx.productSku.create({ data: { productId: pid, ...skuData } });
        }
      }
      await tx.productImage.deleteMany({ where: { productId: pid } });
      await tx.productImage.createMany({
        data: images.map((url, i) => ({ productId: pid, url, sortOrder: i })),
      });
    } else {
      const created = await tx.product.create({ data });
      productId = created.id;
      await tx.productSku.createMany({
        data: skus.map((s) => ({
          productId: created.id,
          name: s.name,
          spec: s.spec,
          price: s.price,
          originalPrice: s.originalPrice,
          stock: s.stock,
          sortOrder: s.sortOrder,
          status: s.status,
        })),
      });
      await tx.productImage.createMany({
        data: images.map((url, i) => ({ productId: created.id, url, sortOrder: i })),
      });
    }
  });

  await writeLog(
    user,
    id ? 'shop.product.update' : 'shop.product.create',
    'product',
    productId,
    `${name}（${slug}）`,
  );

  revalidatePath('/admin/shop/products');
  revalidatePath('/shop');
  revalidatePath('/');
  redirect('/admin/shop/products');
}

/** 删除商品：若已被订单引用则软下架（OFF_SALE），否则物理删除 */
export async function deleteProductAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'shop')) return;

  const product = await db.product.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!product) return;

  const orderItemCount = await db.orderItem.count({ where: { productId: id } });
  if (orderItemCount > 0) {
    await db.product.update({ where: { id }, data: { status: 'OFF_SALE' } });
    await writeLog(user, 'shop.product.off_sale', 'product', id, `${product.name}（存在订单关联，改为下架）`);
  } else {
    await db.product.delete({ where: { id } });
    await writeLog(user, 'shop.product.delete', 'product', id, product.name);
  }

  revalidatePath('/admin/shop/products');
  revalidatePath('/shop');
  revalidatePath('/');
}

/** 商品上架 / 下架切换（ON_SALE ↔ OFF_SALE） */
export async function toggleProductStatusAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'shop')) return;

  const product = await db.product.findUnique({ where: { id }, select: { id: true, name: true, status: true } });
  if (!product) return;

  const next = product.status === 'ON_SALE' ? 'OFF_SALE' : 'ON_SALE';
  await db.product.update({ where: { id }, data: { status: next } });
  await writeLog(
    user,
    next === 'ON_SALE' ? 'shop.product.on_sale' : 'shop.product.off_sale',
    'product',
    id,
    product.name,
  );

  revalidatePath('/admin/shop/products');
  revalidatePath('/shop');
  revalidatePath('/');
}

// ========================= 订单 =========================

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED', 'AFTER_SALE'];

/** 更新订单状态；PENDING → CANCELLED 时恢复 SKU 库存 */
export async function updateOrderStatusAction(orderId: number, statusOrForm: string | FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'shop')) return;

  const status = typeof statusOrForm === 'string' ? statusOrForm : str(statusOrForm.get('status'));
  if (!ORDER_STATUSES.includes(status)) return;

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNo: true, status: true, items: { select: { skuId: true, quantity: true } } },
  });
  if (!order || order.status === status) return;

  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { status } });
    // 取消未支付/待确认订单时恢复库存
    if (status === 'CANCELLED' && order.status === 'PENDING') {
      for (const item of order.items) {
        await tx.productSku.update({
          where: { id: item.skuId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }
  });

  await writeLog(user, 'shop.order.status', 'order', orderId, `${order.orderNo}：${order.status} → ${status}`);
  revalidatePath('/admin/shop/orders');
  revalidatePath(`/admin/shop/orders/${orderId}`);
}

// ========================= 商品分类（仅 shop） =========================

export async function saveShopCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录' };
  if (!canAccessModule(user, 'shop')) return { error: '无权进行商品管理' };

  const idRaw = str(formData.get('id'));
  const id = idRaw ? intOf(formData.get('id'), 0) || null : null;
  const name = str(formData.get('name'));
  const slug = str(formData.get('slug'));
  if (!name) return { error: '请填写分类名称' };
  if (!slug) return { error: '请填写分类 slug（URL 标识）' };

  const status = str(formData.get('status')) || 'ACTIVE';
  if (!['ACTIVE', 'HIDDEN'].includes(status)) return { error: '分类状态不合法' };

  const slugTaken = await db.category.findFirst({
    where: { type: 'shop', slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (slugTaken) return { error: '该 slug 已被其他商品分类占用' };

  const data = {
    name,
    slug,
    description: strOrNull(formData.get('description')),
    sortOrder: intOf(formData.get('sortOrder')),
    status,
  };

  let categoryId = id;
  if (id) {
    const exists = await db.category.findFirst({ where: { id, type: 'shop' }, select: { id: true } });
    if (!exists) return { error: '商品分类不存在' };
    await db.category.update({ where: { id }, data });
  } else {
    const created = await db.category.create({ data: { ...data, type: 'shop' } });
    categoryId = created.id;
  }

  await writeLog(
    user,
    id ? 'shop.category.update' : 'shop.category.create',
    'category',
    categoryId,
    `${name}（${slug}）`,
  );

  revalidatePath('/admin/shop/categories');
  revalidatePath('/shop');
  revalidatePath('/');
  redirect('/admin/shop/categories');
}

/** 删除商品分类：仅限 type='shop' 且无商品引用 */
export async function deleteShopCategoryAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'shop')) return;

  const category = await db.category.findFirst({ where: { id, type: 'shop' }, select: { id: true, name: true } });
  if (!category) return;

  const productCount = await db.product.count({ where: { categoryId: id } });
  if (productCount > 0) return;

  await db.category.delete({ where: { id } });
  await writeLog(user, 'shop.category.delete', 'category', id, category.name);
  revalidatePath('/admin/shop/categories');
  revalidatePath('/shop');
}

// ========================= 营销：Banner =========================

const BANNER_POSITIONS = ['HOME_HERO', 'SHOP_TOP', 'COMMUNITY_TOP'];

export async function saveBannerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录' };
  if (!canAccessModule(user, 'marketing')) return { error: '无权进行营销管理' };

  const idRaw = str(formData.get('id'));
  const id = idRaw ? intOf(formData.get('id'), 0) || null : null;

  const position = str(formData.get('position')) || 'HOME_HERO';
  if (!BANNER_POSITIONS.includes(position)) return { error: '广告位不合法' };
  const title = str(formData.get('title'));
  if (!title) return { error: '请填写 Banner 标题' };
  const imageUrl = str(formData.get('imageUrl'));
  if (!imageUrl) return { error: '请上传 Banner 图片' };

  const status = str(formData.get('status')) || 'ACTIVE';
  if (!['ACTIVE', 'HIDDEN'].includes(status)) return { error: 'Banner 状态不合法' };

  const data = {
    position,
    title,
    subtitle: strOrNull(formData.get('subtitle')),
    imageUrl,
    linkUrl: strOrNull(formData.get('linkUrl')),
    sortOrder: intOf(formData.get('sortOrder')),
    status,
  };

  let bannerId = id;
  if (id) {
    const exists = await db.banner.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return { error: 'Banner 不存在' };
    await db.banner.update({ where: { id }, data });
  } else {
    const created = await db.banner.create({ data });
    bannerId = created.id;
  }

  await writeLog(user, id ? 'marketing.banner.update' : 'marketing.banner.create', 'banner', bannerId, title);
  revalidatePath('/admin/marketing/banners');
  revalidatePath('/');
  redirect('/admin/marketing/banners');
}

export async function deleteBannerAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'marketing')) return;

  const banner = await db.banner.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!banner) return;

  await db.banner.delete({ where: { id } });
  await writeLog(user, 'marketing.banner.delete', 'banner', id, banner.title);
  revalidatePath('/admin/marketing/banners');
  revalidatePath('/');
}

// ========================= 营销：首页模块 =========================

/** 保存单个首页模块（标题 / 显示开关 / 排序） */
export async function saveHomeModuleAction(id: number, formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'marketing')) return;

  const title = str(formData.get('title'));
  const sortOrder = intOf(formData.get('sortOrder'));
  const enabled = formData.getAll('enabled').some((v) => String(v) === 'on');

  await db.homeModule.updateMany({
    where: { id },
    data: {
      ...(title ? { title } : {}),
      enabled,
      sortOrder,
    },
  });

  await writeLog(user, 'marketing.module.save', 'homeModule', id, `${title || '(标题未改)'}：${enabled ? '显示' : '隐藏'} / 排序 ${sortOrder}`);
  revalidatePath('/admin/marketing/modules');
  revalidatePath('/');
}

// ========================= 营销：推荐位 =========================

export async function toggleFeaturedAction(
  targetType: 'species' | 'product',
  targetId: number,
  valueOrForm: boolean | FormData,
): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'marketing')) return;

  const value = typeof valueOrForm === 'boolean' ? valueOrForm : str(valueOrForm.get('value')) === 'true';

  if (targetType === 'species') {
    await db.species.updateMany({ where: { id: targetId }, data: { isRecommended: value } });
    revalidatePath('/admin/marketing/featured');
    revalidatePath('/');
  } else if (targetType === 'product') {
    await db.product.updateMany({ where: { id: targetId }, data: { isRecommended: value } });
    revalidatePath('/admin/marketing/featured');
    revalidatePath('/shop');
    revalidatePath('/');
  } else {
    return;
  }

  await writeLog(user, 'marketing.featured.toggle', targetType, targetId, value ? '设为推荐' : '取消推荐');
}

// ========================= 站点设置（通用 / SEO / 验证） =========================

const SETTING_GROUPS = ['general', 'contact', 'live', 'seo', 'verify'];

/** 批量保存配置（按 formData 的 key/value 逐项 upsert，group 由表单指定） */
export async function saveSettingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录' };

  const group = str(formData.get('group')) || 'general';
  if (!SETTING_GROUPS.includes(group)) return { error: '配置分组不合法' };
  const module: AdminModule = group === 'seo' || group === 'verify' ? 'seo' : 'system';
  if (!canAccessModule(user, module)) return { error: '无权修改该配置' };

  const entries: Array<[string, string]> = [];
  for (const [key, value] of formData.entries()) {
    if (key === 'group') continue;
    if (typeof value !== 'string') continue;
    entries.push([key, value]);
  }
  if (entries.length === 0) return { error: '没有可保存的配置项' };

  for (const [key, value] of entries) {
    if (key === 'hot_searches') {
      if (value.trim()) {
        try {
          const parsed = JSON.parse(value);
          if (!Array.isArray(parsed)) return { error: '热门搜索词需为 JSON 数组，如 ["日本枫树怎么养"]' };
        } catch {
          return { error: '热门搜索词 JSON 格式错误，请填写 JSON 数组' };
        }
      }
    }
    await setSetting(key, value, group);
  }

  await writeLog(user, 'system.setting.save', 'setting', null, `分组 ${group}：${entries.map(([k]) => k).join('、')}`);
  revalidatePath('/', 'layout');
  return { success: '配置已保存' };
}

// ========================= 管理员与权限 =========================

const ADMIN_ROLES = ['SUPER_ADMIN', 'CONTENT_ADMIN', 'COMMUNITY_ADMIN', 'SHOP_ADMIN', 'USER'];

/** 调整管理员角色（仅超级管理员，不允许修改自己） */
export async function updateAdminRoleAction(userId: number, roleOrForm: string | FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== 'SUPER_ADMIN') return;

  const role = typeof roleOrForm === 'string' ? roleOrForm : str(roleOrForm.get('role'));
  if (!ADMIN_ROLES.includes(role)) return;
  if (userId === user.id) return;

  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, nickname: true, role: true } });
  if (!target || target.role === 'USER') return;

  await db.user.update({ where: { id: userId }, data: { role } });
  await writeLog(user, 'system.admin.role', 'user', userId, `${target.nickname}：${target.role} → ${role}`);
  revalidatePath('/admin/system/admins');
}
