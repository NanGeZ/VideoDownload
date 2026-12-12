'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { detectSpam, rateLimit } from '@/lib/rate-limit';
import type { ActionState } from './auth';

/** 发表评论 / 回复（帖子、文章、商品通用） */
export async function addCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录后再评论' };

  const targetType = String(formData.get('targetType') ?? 'post');
  const targetId = Number(formData.get('targetId'));
  const parentId = formData.get('parentId') ? Number(formData.get('parentId')) : null;
  const content = String(formData.get('content') ?? '').trim();
  const path = String(formData.get('path') || '/');

  if (!targetId) return { error: '参数错误' };
  if (content.length < 2 || content.length > 2000) return { error: '评论长度需在 2-2000 字之间' };
  if (detectSpam(content)) return { error: '内容疑似广告，请修改后重试' };

  const limit = rateLimit(`comment:${user.id}`, 10, 60_000);
  if (!limit.ok) return { error: '评论过于频繁，请稍后再试' };

  const comment = await db.comment.create({
    data: { targetType, targetId, userId: user.id, parentId, content },
  });

  // 更新帖子评论计数与最后活跃时间
  if (targetType === 'post') {
    await db.post.update({
      where: { id: targetId },
      data: { commentsCount: { increment: 1 }, lastActivityAt: new Date() },
    });
  }

  // 通知被回复者 / 内容作者
  const notifyIds = new Set<number>();
  if (parentId) {
    const parent = await db.comment.findUnique({ where: { id: parentId } });
    if (parent) notifyIds.add(parent.userId);
  }
  if (targetType === 'post') {
    const post = await db.post.findUnique({ where: { id: targetId } });
    if (post) notifyIds.add(post.userId);
  }
  for (const uid of notifyIds) {
    if (uid === user.id) continue;
    await db.notification.create({
      data: {
        userId: uid,
        type: 'REPLY',
        title: `${user.nickname} 回复了你的内容`,
        content: content.slice(0, 60),
        link: targetType === 'post' ? `/post/${targetId}#comment-${comment.id}` : path,
      },
    });
  }

  revalidatePath(path);
  return { ok: true, success: '评论发布成功' };
}

/** 删除自己的评论（管理员可在后台删除） */
export async function deleteCommentAction(commentId: number, path = '/') {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };

  const comment = await db.comment.findUnique({ where: { id: commentId } });
  if (!comment) return { ok: false, error: '评论不存在' };
  if (comment.userId !== user.id && user.role === 'USER') {
    return { ok: false, error: '无权删除该评论' };
  }

  await db.comment.update({ where: { id: commentId }, data: { status: 'DELETED' } });
  if (comment.targetType === 'post') {
    await db.post.update({
      where: { id: comment.targetId },
      data: { commentsCount: { decrement: 1 } },
    });
  }
  revalidatePath(path);
  return { ok: true, success: '评论已删除' };
}

/** 采纳最佳答案（仅提问者可操作，问答帖专用） */
export async function acceptAnswerAction(postId: number, commentId: number, path = '/') {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };

  const post = await db.post.findUnique({ where: { id: postId } });
  if (!post) return { ok: false, error: '帖子不存在' };
  if (post.userId !== user.id) return { ok: false, error: '只有提问者可以采纳答案' };

  await db.comment.updateMany({
    where: { targetType: 'post', targetId: postId },
    data: { isAccepted: false },
  });
  const comment = await db.comment.update({
    where: { id: commentId },
    data: { isAccepted: true },
  });
  await db.post.update({ where: { id: postId }, data: { acceptedAnswerId: commentId } });

  await db.notification.create({
    data: {
      userId: comment.userId,
      type: 'ACCEPTED',
      title: '你的回答被采纳为最佳答案',
      link: `/post/${postId}#comment-${commentId}`,
    },
  });
  revalidatePath(path);
  return { ok: true, success: '已采纳为最佳答案' };
}
