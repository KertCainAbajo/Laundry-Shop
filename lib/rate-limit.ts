/**
 * Simple in-memory sliding-window rate limiter. Per server instance (good enough for a
 * personal project on Vercel Hobby; not shared across instances).
 */
export interface RateLimiter {
  check(key: string, now?: number): { allowed: boolean; retryAfterS: number };
}

export function createRateLimiter(limit: number, windowMs: number, maxKeys = 5000): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    check(key, now = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, retryAfterS: Math.ceil((windowMs - (now - recent[0])) / 1000) };
      }
      recent.push(now);
      hits.delete(key); // re-insert to keep Map order = least recently used first
      hits.set(key, recent);
      if (hits.size > maxKeys) hits.delete(hits.keys().next().value as string);
      return { allowed: true, retryAfterS: 0 };
    },
  };
}
