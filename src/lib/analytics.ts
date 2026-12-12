import { db } from './db';

export type EventType =
  | 'PAGE_VIEW'
  | 'REGISTER'
  | 'PRODUCT_CLICK'
  | 'CONSULT'
  | 'ORDER_CREATE'
  | 'LIVE_CLICK'
  | 'SEARCH';

/**
 * 记录访问/转化事件（访问量、注册量、商品点击、咨询转化等统计来源）。
 * 服务端调用，失败静默（不影响主流程）。
 */
export async function recordEvent(
  type: EventType,
  opts: {
    userId?: number | null;
    targetType?: string;
    targetId?: number;
    path?: string;
    source?: string | null;
    referer?: string | null;
  } = {},
) {
  try {
    await db.event.create({
      data: {
        type,
        userId: opts.userId ?? null,
        targetType: opts.targetType,
        targetId: opts.targetId,
        path: opts.path,
        source: opts.source ?? null,
        referer: opts.referer ?? null,
      },
    });
  } catch {
    // 统计失败不阻塞业务
  }
}

/** 提取推广来源参数（utm / from / source） */
export function extractSource(searchParams: URLSearchParams | Record<string, string | undefined>) {
  const get = (k: string) =>
    searchParams instanceof URLSearchParams ? searchParams.get(k) : searchParams[k];
  return get('utm_source') || get('from') || get('source') || null;
}
