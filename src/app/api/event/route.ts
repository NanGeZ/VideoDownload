import { NextRequest, NextResponse } from 'next/server';
import { recordEvent, type EventType } from '@/lib/analytics';
import { getCurrentUser } from '@/lib/auth';

const ALLOWED: EventType[] = ['PAGE_VIEW', 'PRODUCT_CLICK', 'CONSULT', 'LIVE_CLICK', 'SEARCH'];

/** 事件上报接口：访问量 / 商品点击 / 咨询转化 / 直播点击（供后台统计分析） */
export async function POST(req: NextRequest) {
  let body: { type?: string; path?: string; targetType?: string; targetId?: number; source?: string; referer?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 });
  }

  const type = body.type as EventType;
  if (!ALLOWED.includes(type)) {
    return NextResponse.json({ error: 'unsupported event' }, { status: 400 });
  }

  const user = await getCurrentUser();
  await recordEvent(type, {
    userId: user?.id ?? null,
    path: body.path?.slice(0, 200),
    targetType: body.targetType,
    targetId: body.targetId,
    source: body.source?.slice(0, 50) ?? null,
    referer: body.referer?.slice(0, 200) ?? null,
  });

  return NextResponse.json({ ok: true });
}
