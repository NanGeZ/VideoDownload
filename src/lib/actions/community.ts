'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { getClientIp, getCurrentUser, hashPassword, verifyPassword } from '@/lib/auth';
import { detectSpam, rateLimit } from '@/lib/rate-limit';
import type { ActionState } from './auth';

const POST_TYPES = ['DISCUSSION', 'IDENTIFY', 'QA', 'SHOWCASE', 'DIARY', 'TRADE'];

interface PostFormValues {
  id: number | null;
  title: string;
  content: string;
  categoryId: number | null;
  type: string;
  speciesId: number | null;
  videoUrl: string | null;
  submitType: string;
  images: string[];
}

function parsePostForm(formData: FormData): PostFormValues {
  return {
    id: Number(formData.get('id')) || null,
    title: String(formData.get('title') ?? '').trim(),
    content: String(formData.get('content') ?? '').trim(),
    categoryId: Number(formData.get('categoryId')) || null,
    type: String(formData.get('type') ?? 'DISCUSSION'),
    speciesId: Number(formData.get('speciesId')) || null,
    videoUrl: String(formData.get('videoUrl') ?? '').trim() || null,
    submitType: String(formData.get('submitType') ?? 'publish'),
    images: formData
      .getAll('images[]')
      .map((v) => String(v).trim())
      .filter(Boolean),
  };
}

function validatePost(data: PostFormValues): string | null {
  if (data.title.length < 2 || data.title.length > 100) return '标题长度需在 2-100 个字符之间';
  if (data.content.length < 10 || data.content.length > 20000) return '正文长度需在 10-20000 个字符之间';
  if (!POST_TYPES.includes(data.type)) return '帖子类型不正确';
  if (detectSpam(data.title) || detectSpam(data.content)) return '内容疑似广告或违规信息，请修改后重试';
  return null;
}

function postStatus(submitType: string) {
  return submitType === 'draft' ? 'PENDING' : 'VISIBLE';
}

/** 发布帖子（publish 直接可见 / draft 存为草稿） */
export async function createPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录后再发帖' };

  const data = parsePostForm(formData);
  const invalid = validatePost(data);
  if (invalid) return { error: invalid };

  const limit = rateLimit(`post:create:${user.id}`, 5, 60_000 * 10);
  if (!limit.ok) return { error: '发帖过于频繁，请稍后再试' };

  if (data.categoryId) {
    const category = await db.category.findFirst({
      where: { id: data.categoryId, type: 'forum' },
      select: { id: true },
    });
    if (!category) return { error: '请选择正确的社区板块' };
  }

  const post = await db.post.create({
    data: {
      userId: user.id,
      categoryId: data.categoryId,
      title: data.title,
      content: data.content,
      type: data.type,
      status: postStatus(data.submitType),
      speciesId: data.speciesId,
      videoUrl: data.videoUrl,
      images: {
        create: data.images.map((url, i) => ({ url, sortOrder: i })),
      },
    },
  });

  await db.user.update({ where: { id: user.id }, data: { postsCount: { increment: 1 } } });
  revalidatePath('/forum');
  if (data.categoryId) {
    const category = await db.category.findUnique({ where: { id: data.categoryId } });
    if (category) revalidatePath(`/forum/${category.slug}`);
  }
  redirect(`/post/${post.id}`);
}

/** 编辑帖子（仅作者） */
export async function updatePostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录' };

  const data = parsePostForm(formData);
  if (!data.id) return { error: '参数错误' };

  const post = await db.post.findUnique({ where: { id: data.id } });
  if (!post || post.status === 'DELETED') return { error: '帖子不存在或已删除' };
  if (post.userId !== user.id) return { error: '无权编辑该帖子' };

  const invalid = validatePost(data);
  if (invalid) return { error: invalid };

  const limit = rateLimit(`post:update:${user.id}`, 10, 60_000 * 10);
  if (!limit.ok) return { error: '操作过于频繁，请稍后再试' };

  if (data.categoryId) {
    const category = await db.category.findFirst({
      where: { id: data.categoryId, type: 'forum' },
      select: { id: true },
    });
    if (!category) return { error: '请选择正确的社区板块' };
  }

  await db.post.update({
    where: { id: data.id },
    data: {
      title: data.title,
      content: data.content,
      categoryId: data.categoryId,
      type: data.type,
      speciesId: data.speciesId,
      videoUrl: data.videoUrl,
      status: postStatus(data.submitType),
    },
  });

  // 图片随表单整体同步（删除旧的，按新顺序重建）
  await db.postImage.deleteMany({ where: { postId: data.id } });
  if (data.images.length > 0) {
    await db.postImage.createMany({
      data: data.images.map((url, i) => ({ postId: data.id as number, url, sortOrder: i })),
    });
  }

  revalidatePath('/forum');
  revalidatePath(`/post/${data.id}`);
  redirect(`/post/${data.id}`);
}

/** 删除帖子（作者或管理员），软删除并扣减发帖数 */
export async function deletePostAction(postId: number, path = '/') {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: '请先登录' };

  const post = await db.post.findUnique({ where: { id: postId } });
  if (!post) return { ok: false, error: '帖子不存在' };
  if (post.userId !== user.id && user.role === 'USER') {
    return { ok: false, error: '无权删除该帖子' };
  }

  if (post.status !== 'DELETED') {
    await db.post.update({ where: { id: postId }, data: { status: 'DELETED' } });
    await db.user.update({
      where: { id: post.userId },
      data: { postsCount: { decrement: 1 } },
    });
  }
  revalidatePath(path);
  revalidatePath('/forum');
  return { ok: true, success: '帖子已删除' };
}

/** 将当前用户的全部通知置为已读（进入消息页时调用） */
export async function markNotificationsReadAction() {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  await db.notification.updateMany({
    where: { userId: user.id, isRead: false },
    data: { isRead: true },
  });
  return { ok: true };
}

/** 修改个人资料（昵称 / 简介 / 头像） */
export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录' };

  const nickname = String(formData.get('nickname') ?? '').trim();
  const bio = String(formData.get('bio') ?? '').trim();
  const avatarUrl = String(formData.get('avatarUrl') ?? '').trim();

  if (nickname.length < 2 || nickname.length > 24) return { error: '昵称长度需在 2-24 个字符之间' };
  if (bio.length > 200) return { error: '个人简介不能超过 200 字' };

  await db.user.update({
    where: { id: user.id },
    data: { nickname, bio: bio || null, avatarUrl: avatarUrl || null },
  });

  revalidatePath('/', 'layout');
  revalidatePath('/account');
  revalidatePath(`/u/${user.id}`);
  return { ok: true, success: '个人资料已更新' };
}

/** 修改登录密码 */
export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: '请先登录' };

  const oldPassword = String(formData.get('oldPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirm = String(formData.get('confirm') ?? '');

  const limit = rateLimit(`password:${user.id}`, 5, 60_000 * 10);
  if (!limit.ok) return { error: '操作过于频繁，请稍后再试' };

  if (!verifyPassword(oldPassword, user.passwordHash)) return { error: '当前密码不正确' };
  if (newPassword.length < 8) return { error: '新密码至少 8 位' };
  if (newPassword !== confirm) return { error: '两次输入的新密码不一致' };
  if (newPassword === oldPassword) return { error: '新密码不能与当前密码相同' };

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: hashPassword(newPassword) },
  });
  return { ok: true, success: '密码修改成功，下次登录请使用新密码' };
}
