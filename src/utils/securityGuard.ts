/**
 * Клиентский анти-брутфорс и санитизация пользовательского ввода.
 */

interface AttemptBucket {
  fails: number;
  blockedUntil: number;
}

const attemptBuckets = new Map<string, AttemptBucket>();

export function checkClientRateLimit(bucketKey: string): {
  allowed: boolean;
  waitSec: number;
} {
  const b = attemptBuckets.get(bucketKey);
  if (!b) return { allowed: true, waitSec: 0 };
  const now = Date.now();
  if (b.blockedUntil > now) {
    return {
      allowed: false,
      waitSec: Math.ceil((b.blockedUntil - now) / 1000),
    };
  }
  return { allowed: true, waitSec: 0 };
}

export function recordClientPasswordResult(bucketKey: string, success: boolean): void {
  if (success) {
    attemptBuckets.delete(bucketKey);
    return;
  }
  const prev = attemptBuckets.get(bucketKey) ?? { fails: 0, blockedUntil: 0 };
  const fails = prev.fails + 1;
  // После 5 подряд ошибок — пауза 15 сек; после 8 — 60 сек
  let blockedUntil = 0;
  if (fails >= 8) {
    blockedUntil = Date.now() + 60_000;
  } else if (fails >= 5) {
    blockedUntil = Date.now() + 15_000;
  }
  attemptBuckets.set(bucketKey, { fails, blockedUntil });
}

export function sanitizeInputText(raw: string, maxLen = 120): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}
