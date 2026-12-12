import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import path from 'path';
import { Readable } from 'stream';
import { NextRequest, NextResponse } from 'next/server';

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

/**
 * 运行时上传文件服务（/uploads/*）
 * Next.js 生产模式下 public 目录清单在构建时固定，后台运行时上传的图片
 * 无法经静态清单访问；本路由直接从磁盘读取上传目录，保证上传即时可用。
 */
export async function GET(_req: NextRequest, { params }: { params: { path: string[] } }) {
  const segments = params.path.map((s) => s.trim());
  if (segments.length === 0 || segments.some((s) => s.includes('..') || s.includes('/') || s.includes('\\'))) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const ext = path.extname(segments[segments.length - 1]).slice(1).toLowerCase();
  const mime = MIME[ext];
  if (!mime) return new NextResponse('Not Found', { status: 404 });

  const base = path.join(process.cwd(), 'public', 'uploads');
  const filePath = path.join(base, ...segments);
  if (!filePath.startsWith(base + path.sep)) {
    return new NextResponse('Not Found', { status: 404 });
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) return new NextResponse('Not Found', { status: 404 });

    const stream = Readable.toWeb(createReadStream(filePath)) as ReadableStream;
    return new NextResponse(stream, {
      headers: {
        'Content-Type': mime,
        'Content-Length': String(info.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Not Found', { status: 404 });
  }
}
