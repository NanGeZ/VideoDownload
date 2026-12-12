import { randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

/** 图片上传（登录用户可用）：类型、大小校验后存入 public/uploads */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });

  const limit = rateLimit(`upload:${user.id}`, 20, 60_000);
  if (!limit.ok) return NextResponse.json({ error: '上传过于频繁' }, { status: 429 });

  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: '缺少文件' }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: '文件不能超过 5MB' }, { status: 400 });
  }
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json({ error: '仅支持 JPG/PNG/WebP/GIF/SVG 图片' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  // 文件头魔数校验（防伪装文件），任何大小的非 SVG 文件都必须通过
  if (ext !== 'svg') {
    const isPng = buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isGif = buffer.length >= 4 && buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38;
    const isWebp =
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
    if (!isPng && !isJpeg && !isGif && !isWebp) {
      return NextResponse.json({ error: '文件内容与图片格式不符' }, { status: 400 });
    }
  } else if (buffer.length === 0) {
    return NextResponse.json({ error: '文件内容为空' }, { status: 400 });
  }

  const now = new Date();
  const dir = path.join(process.cwd(), 'public', 'uploads', `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`);
  await mkdir(dir, { recursive: true });

  const filename = `${randomBytes(8).toString('hex')}.${ext}`;
  await writeFile(path.join(dir, filename), buffer);

  const url = `/uploads/${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}/${filename}`;
  await db.mediaAsset.create({
    data: {
      url,
      filename: file.name || filename,
      mimeType: file.type,
      size: file.size,
      uploaderId: user.id,
    },
  });

  return NextResponse.json({ ok: true, url });
}
