// shortcut: in-memory limiter, per API process; move to Redis when the API runs on several instances.

/** Fixed-window counter: `hit(key)` is true once `max` attempts in `windowMs` are exceeded. */
export function rateLimiter(max: number, windowMs: number) {
  const attempts = new Map<string, { count: number; resetAt: number }>();
  return function hit(key: string): boolean {
    const now = Date.now();
    const entry = attempts.get(key);
    if (!entry || entry.resetAt < now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      return false;
    }
    entry.count += 1;
    return entry.count > max;
  };
}

/** Client IP behind the proxy, for rate-limit keys. */
export const clientIp = (header: string | undefined) => header?.split(",")[0]?.trim() || "local";
