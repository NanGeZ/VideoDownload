/**
 * 进程内滑动窗口限流（防刷帖 / 防恶意注册 / 接口限流）。
 * 单实例部署足够；多实例横向扩展时迁移至 Redis（见 docs/重要假设记录.md）。
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    return { ok: false, retryAfterMs: windowMs - (now - hits[0]) };
  }
  hits.push(now);
  buckets.set(key, hits);
  // 定期清理，避免内存增长
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
  return { ok: true, retryAfterMs: 0 };
}

/** 简单垃圾内容识别（广告词 / 联系方式轰炸等），词库可在后台「安全设置」维护 */
const SPAM_PATTERNS = [
  /加\s*(微信|VX|V信|qq)\s*[：:]?\s*\w{5,}/i,
  /https?:\/\/\S{0,20}(代购|刷单|兼职|博彩|发财)/,
  /(便宜出|速加|点击链接|限时领取).{0,20}(微信|扫码|私聊)/,
];

export function detectSpam(content: string) {
  return SPAM_PATTERNS.some((p) => p.test(content));
}
