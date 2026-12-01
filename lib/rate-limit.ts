import { getConfig } from "@/lib/config";

const hitsByIp = new Map<string, number[]>();

export function resetRateLimits(): void {
  hitsByIp.clear();
}

export function checkRateLimit(
  ip: string,
  now = Date.now(),
): { ok: true } | { ok: false; retryAfterMs: number } {
  const { rateLimitMax, rateLimitWindowMs } = getConfig();
  const recent = (hitsByIp.get(ip) ?? []).filter((stamp) => now - stamp < rateLimitWindowMs);

  if (recent.length >= rateLimitMax) {
    const oldest = recent[0] ?? now;
    hitsByIp.set(ip, recent);
    return { ok: false, retryAfterMs: Math.max(0, oldest + rateLimitWindowMs - now) };
  }

  recent.push(now);
  hitsByIp.set(ip, recent);

  if (hitsByIp.size > 5_000) {
    const oldestKey = hitsByIp.keys().next().value;
    if (oldestKey) hitsByIp.delete(oldestKey);
  }

  return { ok: true };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}
