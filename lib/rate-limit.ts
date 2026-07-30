/**
 * تحديد معدل الطلبات حسب عنوان IP — نافذة ثابتة داخل الذاكرة.
 * كافٍ لنسخة واحدة؛ عند التوسع الأفقي يُستبدل بمخزن مشترك (مثل Redis).
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// تنظيف دوري حتى لا تتراكم العناوين القديمة في الذاكرة
const SWEEP_INTERVAL = 60_000;
let lastSweep = Date.now();

function sweep(now: number): void {
  if (now - lastSweep < SWEEP_INTERVAL) return;
  lastSweep = now;
  buckets.forEach((b, key) => {
    if (b.resetAt <= now) buckets.delete(key);
  });
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(ip: string, scope: string, limit: number, windowMs = 60_000): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const key = `${scope}:${ip}`;
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((b.resetAt - now) / 1000));
  return {
    allowed: b.count <= limit,
    remaining: Math.max(0, limit - b.count),
    retryAfterSeconds,
  };
}

/** استخراج عنوان العميل من ترويسات الوسيط (Vercel/بروكسي) مع سقوط آمن */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
