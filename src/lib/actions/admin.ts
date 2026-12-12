'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { canAccessModule } from '@/lib/permissions';
import { readingMinutes, slugify } from '@/lib/utils';
import type { ActionState } from './auth';

const ARTICLE_STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED'];
const ARTICLE_TYPES = ['OFFICIAL', 'USER', 'AI_ASSISTED'];
const CATEGORY_TYPES = ['wiki', 'forum', 'guide', 'shop', 'article'];
const USER_ROLES = ['SUPER_ADMIN', 'CONTENT_ADMIN', 'COMMUNITY_ADMIN', 'SHOP_ADMIN', 'USER'];
const PAGE_TEMPLATES = ['default', 'about', 'contact'];

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function textOrNull(formData: FormData, key: string) {
  return text(formData, key) || null;
}

function numberOrNull(formData: FormData, key: string) {
  const raw = text(formData, key);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

// ========================= 文章 =========================

export async function saveArticleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return { error: '无权限' };

  const id = numberOrNull(formData, 'id');
  const title = text(formData, 'title');
  const slug = text(formData, 'slug') || slugify(title);
  const categoryId = numberOrNull(formData, 'categoryId');
  const summary = text(formData, 'summary');
  const coverUrl = text(formData, 'coverUrl');
  const content = String(formData.get('content') ?? '');
  const contentType = text(formData, 'contentType') || 'OFFICIAL';
  const status = text(formData, 'status') || 'DRAFT';
  const isFeatured = formData.get('isFeatured') === 'on';
  const readingRaw = numberOrNull(formData, 'readingMinutes');

  if (!title) return { error: '请填写文章标题' };
  if (!slug) return { error: 'slug 不能为空' };
  if (!ARTICLE_TYPES.includes(contentType)) return { error: '内容来源无效' };
  if (!ARTICLE_STATUSES.includes(status)) return { error: '文章状态无效' };

  const duplicate = await db.article.findFirst({
    where: { slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (duplicate) return { error: 'slug 已被其他文章占用' };

  const existing = id ? await db.article.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: '文章不存在' };

  const data = {
    title,
    slug,
    categoryId: categoryId || null,
    summary: summary || null,
    coverUrl: coverUrl || null,
    content,
    contentType,
    status,
    isFeatured,
    readingMinutes: readingRaw && readingRaw > 0 ? Math.round(readingRaw) : readingMinutes(content),
    seoTitle: textOrNull(formData, 'seoTitle'),
    seoDescription: textOrNull(formData, 'seoDescription'),
    seoKeywords: textOrNull(formData, 'seoKeywords'),
    canonical: textOrNull(formData, 'canonical'),
    robots: textOrNull(formData, 'robots'),
    ...(status === 'PUBLISHED'
      ? {
          publishedAt: existing?.publishedAt ?? new Date(),
          reviewedById: user.id,
          reviewedAt: new Date(),
        }
      : {}),
  };

  const article = id
    ? await db.article.update({ where: { id }, data })
    : await db.article.create({ data: { ...data, authorId: user.id } });

  await db.operationLog.create({
    data: {
      userId: user.id,
      action: id ? 'article.update' : 'article.create',
      targetType: 'article',
      targetId: article.id,
      detail: `《${title}》 status=${status}`,
    },
  });

  revalidatePath('/admin/content/articles');
  redirect('/admin/content/articles');
}

export async function deleteArticleAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return;
  if (!id) return;

  await db.article.delete({ where: { id } });
  await db.operationLog.create({
    data: { userId: user.id, action: 'article.delete', targetType: 'article', targetId: id, detail: '删除文章' },
  });
  revalidatePath('/admin/content/articles');
}

// ========================= 品种百科 =========================

export async function saveSpeciesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return { error: '无权限' };

  const id = numberOrNull(formData, 'id');
  const nameZh = text(formData, 'nameZh');
  const slug = text(formData, 'slug') || slugify(nameZh);
  const faq = text(formData, 'faq');
  const verificationStatus = text(formData, 'verificationStatus') || 'PENDING';
  const status = text(formData, 'status') || 'PUBLISHED';

  if (!nameZh) return { error: '请填写品种中文名' };
  if (!slug) return { error: 'slug 不能为空' };
  if (!['VERIFIED', 'PENDING', 'CORRECTING'].includes(verificationStatus)) return { error: '核实状态无效' };
  if (!['PUBLISHED', 'DRAFT'].includes(status)) return { error: '品种状态无效' };
  if (faq) {
    try {
      JSON.parse(faq);
    } catch {
      return { error: 'FAQ 需为合法 JSON，格式：[{"q":"…","a":"…"}]' };
    }
  }

  const duplicate = await db.species.findFirst({
    where: { slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (duplicate) return { error: 'slug 已被其他品种占用' };

  const existing = id ? await db.species.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: '品种不存在' };

  const sortOrder = numberOrNull(formData, 'sortOrder') ?? 0;
  const data = {
    slug,
    nameZh,
    nameEn: textOrNull(formData, 'nameEn'),
    alias: textOrNull(formData, 'alias'),
    scientificName: textOrNull(formData, 'scientificName'),
    family: textOrNull(formData, 'family'),
    genus: textOrNull(formData, 'genus'),
    origin: textOrNull(formData, 'origin'),
    intro: textOrNull(formData, 'intro'),
    leafTrait: textOrNull(formData, 'leafTrait'),
    springColor: textOrNull(formData, 'springColor'),
    summerColor: textOrNull(formData, 'summerColor'),
    autumnColor: textOrNull(formData, 'autumnColor'),
    branchTrait: textOrNull(formData, 'branchTrait'),
    growthHabit: textOrNull(formData, 'growthHabit'),
    plantShape: textOrNull(formData, 'plantShape'),
    suitableEnv: textOrNull(formData, 'suitableEnv'),
    hardiness: textOrNull(formData, 'hardiness'),
    lightNeed: textOrNull(formData, 'lightNeed'),
    growthRate: textOrNull(formData, 'growthRate'),
    careDifficulty: textOrNull(formData, 'careDifficulty'),
    propagation: textOrNull(formData, 'propagation'),
    tissueCulture: textOrNull(formData, 'tissueCulture'),
    faq: faq || null,
    verificationStatus,
    sourceNote: textOrNull(formData, 'sourceNote'),
    coverUrl: textOrNull(formData, 'coverUrl'),
    isRecommended: formData.get('isRecommended') === 'on',
    sortOrder,
    status,
    seoTitle: textOrNull(formData, 'seoTitle'),
    seoDescription: textOrNull(formData, 'seoDescription'),
    seoKeywords: textOrNull(formData, 'seoKeywords'),
    canonical: textOrNull(formData, 'canonical'),
    robots: textOrNull(formData, 'robots'),
  };

  const species = id
    ? await db.species.update({ where: { id }, data })
    : await db.species.create({ data });

  // 重建图片集：第一张为封面
  const images = formData
    .getAll('images[]')
    .map((v) => String(v).trim())
    .filter(Boolean);
  await db.speciesImage.deleteMany({ where: { speciesId: species.id } });
  if (images.length > 0) {
    await db.speciesImage.createMany({
      data: images.map((url, index) => ({
        speciesId: species.id,
        url,
        isCover: index === 0,
        sortOrder: index,
      })),
    });
  }

  await db.operationLog.create({
    data: {
      userId: user.id,
      action: id ? 'species.update' : 'species.create',
      targetType: 'species',
      targetId: species.id,
      detail: `${nameZh}（${slug}） verificationStatus=${verificationStatus}`,
    },
  });

  revalidatePath('/admin/content/species');
  redirect('/admin/content/species');
}

export async function deleteSpeciesAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return;
  if (!id) return;

  await db.species.delete({ where: { id } });
  await db.operationLog.create({
    data: { userId: user.id, action: 'species.delete', targetType: 'species', targetId: id, detail: '删除品种' },
  });
  revalidatePath('/admin/content/species');
}

// ========================= 页面 =========================

export async function savePageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return { error: '无权限' };

  const id = numberOrNull(formData, 'id');
  const title = text(formData, 'title');
  const slug = text(formData, 'slug') || slugify(title);
  const template = text(formData, 'template') || 'default';
  const status = text(formData, 'status') || 'PUBLISHED';

  if (!title) return { error: '请填写页面标题' };
  if (!slug) return { error: 'slug 不能为空' };
  if (!PAGE_TEMPLATES.includes(template)) return { error: '模板无效' };
  if (!['PUBLISHED', 'DRAFT'].includes(status)) return { error: '页面状态无效' };

  const duplicate = await db.page.findFirst({
    where: { slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (duplicate) return { error: 'slug 已被其他页面占用' };

  const existing = id ? await db.page.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: '页面不存在' };

  const data = {
    slug,
    title,
    summary: textOrNull(formData, 'summary'),
    coverUrl: textOrNull(formData, 'coverUrl'),
    content: String(formData.get('content') ?? ''),
    template,
    status,
    seoTitle: textOrNull(formData, 'seoTitle'),
    seoDescription: textOrNull(formData, 'seoDescription'),
    seoKeywords: textOrNull(formData, 'seoKeywords'),
    canonical: textOrNull(formData, 'canonical'),
    robots: textOrNull(formData, 'robots'),
  };

  const page = id
    ? await db.page.update({ where: { id }, data })
    : await db.page.create({ data });

  await db.operationLog.create({
    data: {
      userId: user.id,
      action: id ? 'page.update' : 'page.create',
      targetType: 'page',
      targetId: page.id,
      detail: `${title}（${slug}）`,
    },
  });

  revalidatePath('/admin/content/pages');
  redirect('/admin/content/pages');
}

export async function deletePageAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return;
  if (!id) return;

  await db.page.delete({ where: { id } });
  await db.operationLog.create({
    data: { userId: user.id, action: 'page.delete', targetType: 'page', targetId: id, detail: '删除页面' },
  });
  revalidatePath('/admin/content/pages');
}

// ========================= 分类 =========================

export async function saveCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return { error: '无权限' };

  const id = numberOrNull(formData, 'id');
  const type = text(formData, 'type') || 'forum';
  const name = text(formData, 'name');
  const slug = text(formData, 'slug') || slugify(name);
  const status = text(formData, 'status') || 'ACTIVE';

  if (!CATEGORY_TYPES.includes(type)) return { error: '分类类型无效' };
  if (!name) return { error: '请填写分类名称' };
  if (!slug) return { error: 'slug 不能为空' };
  if (!['ACTIVE', 'HIDDEN'].includes(status)) return { error: '分类状态无效' };

  const duplicate = await db.category.findFirst({
    where: { type, slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (duplicate) return { error: '同类型下 slug 已被占用' };

  const existing = id ? await db.category.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: '分类不存在' };

  const data = {
    type,
    name,
    slug,
    description: textOrNull(formData, 'description'),
    coverUrl: textOrNull(formData, 'coverUrl'),
    sortOrder: numberOrNull(formData, 'sortOrder') ?? 0,
    status,
  };

  const category = id
    ? await db.category.update({ where: { id }, data })
    : await db.category.create({ data });

  await db.operationLog.create({
    data: {
      userId: user.id,
      action: id ? 'category.update' : 'category.create',
      targetType: 'category',
      targetId: category.id,
      detail: `${type} / ${name}（${slug}）`,
    },
  });

  revalidatePath('/admin/content/categories');
  redirect(`/admin/content/categories?type=${type}`);
}

export async function deleteCategoryAction(id: number): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return { error: '无权限' };
  if (!id) return { error: '参数错误' };

  const category = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { children: true, posts: true, articles: true, products: true } } },
  });
  if (!category) return { error: '分类不存在' };
  if (category._count.children > 0) return { error: '该分类下存在子分类，无法删除' };

  const contentCount =
    category.type === 'forum'
      ? category._count.posts
      : category.type === 'shop'
        ? category._count.products
        : category._count.articles;
  if (contentCount > 0) return { error: '该分类下存在关联内容，无法删除' };

  await db.category.delete({ where: { id } });
  await db.operationLog.create({
    data: {
      userId: user.id,
      action: 'category.delete',
      targetType: 'category',
      targetId: id,
      detail: `删除分类 ${category.type} / ${category.name}`,
    },
  });
  revalidatePath('/admin/content/categories');
  return { success: '分类已删除' };
}

// ========================= 标签 =========================

export async function deleteTagAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return;
  if (!id) return;

  await db.tag.delete({ where: { id } });
  await db.operationLog.create({
    data: { userId: user.id, action: 'tag.delete', targetType: 'tag', targetId: id, detail: '删除标签' },
  });
  revalidatePath('/admin/content/categories');
}

// ========================= 纠错审核 =========================

export async function handleCorrectionAction(
  correctionId: number,
  action: 'accept' | 'reject',
  adminNote: string,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'content')) return { error: '无权限' };
  if (!correctionId) return { error: '参数错误' };

  const correction = await db.speciesCorrection.findUnique({ where: { id: correctionId } });
  if (!correction) return { error: '纠错记录不存在' };
  if (correction.status !== 'PENDING') return { error: '该纠错已处理' };

  const handledAt = new Date();
  await db.speciesCorrection.update({
    where: { id: correctionId },
    data: {
      status: action === 'accept' ? 'ACCEPTED' : 'REJECTED',
      adminNote: adminNote.trim() || null,
      handledAt,
    },
  });

  if (action === 'accept') {
    await db.species.update({
      where: { id: correction.speciesId },
      data: { verificationStatus: 'VERIFIED' },
    });
  }

  await db.operationLog.create({
    data: {
      userId: user.id,
      action: `correction.${action}`,
      targetType: 'speciesCorrection',
      targetId: correctionId,
      detail: `品种#${correction.speciesId} 纠错${action === 'accept' ? '通过' : '驳回'}${adminNote.trim() ? `：${adminNote.trim()}` : ''}`,
    },
  });

  revalidatePath('/admin/content/corrections');
  return { success: action === 'accept' ? '已通过该纠错' : '已驳回该纠错' };
}

// ========================= 社区内容审核 =========================

type PostModerationAction = 'hide' | 'show' | 'feature' | 'unfeature' | 'essence' | 'unessence' | 'delete';

export async function moderatePostAction(postId: number, action: PostModerationAction): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'community')) return;
  if (!postId) return;

  const data: Record<string, boolean | string> = {};
  if (action === 'hide') data.status = 'HIDDEN';
  else if (action === 'show') data.status = 'VISIBLE';
  else if (action === 'feature') data.isFeatured = true;
  else if (action === 'unfeature') data.isFeatured = false;
  else if (action === 'essence') data.isEssence = true;
  else if (action === 'unessence') data.isEssence = false;
  else if (action === 'delete') data.status = 'DELETED';
  else return;

  await db.post.update({ where: { id: postId }, data });
  await db.operationLog.create({
    data: {
      userId: user.id,
      action: `post.${action}`,
      targetType: 'post',
      targetId: postId,
      detail: `帖子审核 ${action}`,
    },
  });
  revalidatePath('/admin/community/posts');
}

export async function moderateCommentAction(
  commentId: number,
  action: 'hide' | 'show' | 'delete',
): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'community')) return;
  if (!commentId) return;

  const data: Record<string, string> = {};
  if (action === 'hide') data.status = 'HIDDEN';
  else if (action === 'show') data.status = 'VISIBLE';
  else if (action === 'delete') data.status = 'DELETED';
  else return;

  await db.comment.update({ where: { id: commentId }, data });
  await db.operationLog.create({
    data: {
      userId: user.id,
      action: `comment.${action}`,
      targetType: 'comment',
      targetId: commentId,
      detail: `评论审核 ${action}`,
    },
  });
  revalidatePath('/admin/community/comments');
}

// ========================= 举报处理 =========================

export async function handleReportAction(
  reportId: number,
  action: 'resolve' | 'dismiss',
  note: string,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'community')) return { error: '无权限' };
  if (!reportId) return { error: '参数错误' };

  const report = await db.report.findUnique({ where: { id: reportId } });
  if (!report) return { error: '举报记录不存在' };
  if (report.status !== 'PENDING') return { error: '该举报已处理' };

  await db.report.update({
    where: { id: reportId },
    data: {
      status: action === 'resolve' ? 'RESOLVED' : 'DISMISSED',
      handledById: user.id,
      handledAt: new Date(),
      handleNote: note.trim() || null,
    },
  });

  await db.operationLog.create({
    data: {
      userId: user.id,
      action: `report.${action}`,
      targetType: 'report',
      targetId: reportId,
      detail: `${report.targetType}#${report.targetId} 举报${action === 'resolve' ? '处理' : '忽略'}${note.trim() ? `：${note.trim()}` : ''}`,
    },
  });

  revalidatePath('/admin/community/reports');
  return { success: action === 'resolve' ? '已处理该举报' : '已忽略该举报' };
}

// ========================= 用户管理 =========================

export async function banUserAction(userId: number, action: 'ban' | 'unban'): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'community')) return;
  if (!userId) return;

  await db.user.update({
    where: { id: userId },
    data: { status: action === 'ban' ? 'BANNED' : 'ACTIVE' },
  });
  if (action === 'ban') {
    await db.session.deleteMany({ where: { userId } });
  }
  await db.operationLog.create({
    data: {
      userId: user.id,
      action: `user.${action}`,
      targetType: 'user',
      targetId: userId,
      detail: action === 'ban' ? '封禁用户并清除会话' : '解除封禁',
    },
  });
  revalidatePath('/admin/community/users');
}

export async function updateUserRoleAction(userId: number, role: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !canAccessModule(user, 'community')) return { error: '无权限' };
  if (!userId) return { error: '参数错误' };
  if (!USER_ROLES.includes(role)) return { error: '角色无效' };
  if (userId === user.id) return { error: '不能修改自己的角色' };

  await db.user.update({ where: { id: userId }, data: { role } });
  await db.operationLog.create({
    data: {
      userId: user.id,
      action: 'user.role',
      targetType: 'user',
      targetId: userId,
      detail: `修改角色为 ${role}`,
    },
  });
  revalidatePath('/admin/community/users');
  return { success: '角色已更新' };
}
