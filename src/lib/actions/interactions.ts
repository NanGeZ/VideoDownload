'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type TargetType = 'species' | 'post' | 'article' | 'product' | 'comment';

const COUNTER_FIELDS: Record<TargetType, string> = {
  species: 'favoritesCount',
  post: 'likesCount',
  article: 'favoritesCount',
  product: 'salesCount', // 商品无点赞计数，忽略
  comment: 'likesCount',
};

async function updateCounter(targetType: TargetType, targetId: number, delta: number, field: string) {
  const model = {
    species: db.species,
    post: db.post,
    article: db.article,
    product: db.product,
    comment: db.comment,
  }[targetType] as unknown as { update: (args: unknown) => Promise<unknown> };

  if (targetType === 'product' && field === 'salesCount') return;
  await model.update({
    where: { id: targetId },
    data: { [field]: { increment: delta } },
  });
}

async function notify(ownerId: number, type: string, title: string, link: string) {
  const user = await getCurrentUser();
  if (!user || user.id === ownerId) return;
  await db.notification.create({
    data: { userId: ownerId, type, title, link },
  });
}

async function targetOwner(targetType: TargetType, targetId: number): Promise<number | null> {
  switch (targetType) {
    case 'post': {
      const p = await db.post.findUnique({ where: { id: targetId }, select: { userId: true } });
      return p?.userId ?? null;
    }
    case 'comment': {
      const c = await db.comment.findUnique({ where: { id: targetId }, select: { userId: true } });
      return c?.userId ?? null;
    }
    case 'article': {
      const a = await db.article.findUnique({ where: { id: targetId }, select: { authorId: true } });
      return a?.authorId ?? null;
    }
    default:
      return null;
  }
}

/** 点赞 / 取消点赞（返回最新状态） */
export async function toggleLikeAction(targetType: TargetType, targetId: number, path = '/') {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录', liked: false, count: 0 };

  const key = { userId: user.id, targetType, targetId };
  const existing = await db.like.findUnique({
    where: { userId_targetType_targetId: key },
  });

  if (existing) {
    await db.like.delete({ where: { id: existing.id } });
    await updateCounter(targetType, targetId, -1, COUNTER_FIELDS[targetType]);
    revalidatePath(path);
    return { ok: true, liked: false };
  }

  await db.like.create({ data: key });
  await updateCounter(targetType, targetId, 1, COUNTER_FIELDS[targetType]);
  const owner = await targetOwner(targetType, targetId);
  if (owner) await notify(owner, 'LIKE', `${user.nickname} 赞了你的内容`, path);
  revalidatePath(path);
  return { ok: true, liked: true };
}

/** 收藏 / 取消收藏 */
export async function toggleFavoriteAction(targetType: TargetType, targetId: number, path = '/') {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录', favorited: false };

  const key = { userId: user.id, targetType, targetId };
  const existing = await db.favorite.findUnique({
    where: { userId_targetType_targetId: key },
  });

  if (existing) {
    await db.favorite.delete({ where: { id: existing.id } });
    if (targetType === 'species' || targetType === 'article') {
      await updateCounter(targetType, targetId, -1, 'favoritesCount');
    }
    revalidatePath(path);
    return { ok: true, favorited: false };
  }

  await db.favorite.create({ data: key });
  if (targetType === 'species' || targetType === 'article') {
    await updateCounter(targetType, targetId, 1, 'favoritesCount');
  }
  revalidatePath(path);
  return { ok: true, favorited: true };
}

/** 关注 / 取消关注用户 */
export async function toggleFollowAction(userId: number, path = '/') {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录', following: false };
  if (user.id === userId) return { ok: false, error: '不能关注自己', following: false };

  const existing = await db.follow.findUnique({
    where: { followerId_followingId: { followerId: user.id, followingId: userId } },
  });

  if (existing) {
    await db.follow.delete({ where: { id: existing.id } });
    await db.user.update({ where: { id: userId }, data: { followersCount: { decrement: 1 } } });
    await db.user.update({ where: { id: user.id }, data: { followingCount: { decrement: 1 } } });
    revalidatePath(path);
    return { ok: true, following: false };
  }

  await db.follow.create({ data: { followerId: user.id, followingId: userId } });
  await db.user.update({ where: { id: userId }, data: { followersCount: { increment: 1 } } });
  await db.user.update({ where: { id: user.id }, data: { followingCount: { increment: 1 } } });
  await notify(userId, 'FOLLOW', `${user.nickname} 关注了你`, `/u/${user.id}`);
  revalidatePath(path);
  return { ok: true, following: true };
}

/** 举报内容（进入后台举报管理队列） */
export async function submitReportAction(
  targetType: string,
  targetId: number,
  reason: string,
  detail = '',
  path = '/',
) {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };
  if (!reason.trim()) return { ok: false, error: '请填写举报原因' };

  const recent = await db.report.count({
    where: { reporterId: user.id, createdAt: { gte: new Date(Date.now() - 60_000) } },
  });
  if (recent >= 5) return { ok: false, error: '举报过于频繁，请稍后再试' };

  await db.report.create({
    data: { targetType, targetId, reporterId: user.id, reason, detail },
  });
  revalidatePath(path);
  return { ok: true, success: '举报已提交，管理员会尽快处理' };
}

/** 提交品种纠错/补充 */
export async function submitCorrectionAction(speciesId: number, content: string, path = '/') {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };
  if (content.trim().length < 5) return { ok: false, error: '请填写具体的纠错内容' };

  await db.speciesCorrection.create({
    data: { speciesId, userId: user.id, content: content.trim() },
  });
  revalidatePath(path);
  return { ok: true, success: '感谢补充！资料将在审核后更新' };
}
