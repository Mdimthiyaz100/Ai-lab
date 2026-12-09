interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  backend: 'upstash' | 'memory';
}

/**
 * In-memory sliding-window rate limiter (development fallback only).
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || now >= existing.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0, backend: 'memory' };
  }

  if (existing.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds, backend: 'memory' };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0, backend: 'memory' };
}

/**
 * Distributed rate limiter using Upstash Redis REST API.
 * In production (NODE_ENV === 'production'), Upstash Redis is required and
 * will NOT silently fall back to in-memory limiting.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!redisUrl || !redisToken) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production for distributed rate limiting.'
      );
    }
    return checkRateLimit(key, limit, windowMs);
  }

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const redisKey = `rl:${key}`;
  const res = await fetch(`${redisUrl.replace(/\/+$/, '')}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${redisToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', redisKey],
      ['EXPIRE', redisKey, windowSeconds, 'NX'],
      ['TTL', redisKey],
    ]),
    signal: AbortSignal.timeout(3_000),
  });

  if (!res.ok) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Upstash rate limit request failed with HTTP ${res.status}.`);
    }
    return checkRateLimit(key, limit, windowMs);
  }

  const data = (await res.json()) as Array<{ result?: number }>;
  const count = Number(data?.[0]?.result ?? 1);
  const ttl = Number(data?.[2]?.result ?? windowSeconds);

  if (count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, ttl > 0 ? ttl : windowSeconds),
      backend: 'upstash',
    };
  }

  return { allowed: true, retryAfterSeconds: 0, backend: 'upstash' };
}

/**
 * Extracts trusted client IP, prioritizing Vercel's x-vercel-forwarded-for
 * and x-real-ip headers before falling back to x-forwarded-for.
 */
export function getClientIp(req: Request): string {
  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || 'unknown';
}
