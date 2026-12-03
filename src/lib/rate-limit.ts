interface Bucket {
  tokens: number;
  lastRefill: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  maxTokens = 10,
  refillWindowMs = 60_000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing) {
    buckets.set(key, { tokens: maxTokens - 1, lastRefill: now });
    return { allowed: true, retryAfterSec: 0 };
  }

  const elapsed = now - existing.lastRefill;
  const refillRate = maxTokens / refillWindowMs;
  const replenished = Math.min(maxTokens, existing.tokens + elapsed * refillRate);

  if (replenished < 1) {
    const needed = 1 - replenished;
    const retryAfterSec = Math.ceil(needed / refillRate / 1000);
    buckets.set(key, { tokens: replenished, lastRefill: now });
    return { allowed: false, retryAfterSec };
  }

  buckets.set(key, { tokens: replenished - 1, lastRefill: now });
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimits(): void {
  buckets.clear();
}
