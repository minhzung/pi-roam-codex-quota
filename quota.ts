export type QuotaWindow = { left: number; resetAt: number | null };
export type Reading = { short: QuotaWindow | null; weekly: QuotaWindow | null };

export function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function parseQuota(payload: unknown, now = Date.now()): Reading | null {
  const result = record(payload);
  const bucket = record(record(result?.rateLimitsByLimitId)?.codex ?? result?.rateLimits);
  if (!bucket || (bucket.limitId != null && bucket.limitId !== "codex")) return null;
  const reading: Reading = { short: null, weekly: null };
  for (const item of [record(bucket.primary), record(bucket.secondary)]) {
    if (!item) continue;
    const { usedPercent, windowDurationMins, resetsAt } = item;
    if (typeof usedPercent !== "number" || !Number.isFinite(usedPercent) || usedPercent < 0 || usedPercent > 100) continue;
    const key = windowDurationMins === 300 ? "short" : windowDurationMins === 10080 ? "weekly" : null;
    if (!key || reading[key]) continue;
    const resetAt = typeof resetsAt === "number" && Number.isSafeInteger(resetsAt) && resetsAt > 0 && resetsAt <= 8.64e12
      ? resetsAt * 1000
      : null;
    if (resetAt !== null && resetAt <= now) continue;
    reading[key] = { left: Math.floor(100 - usedPercent), resetAt };
  }
  return reading.short || reading.weekly ? reading : null;
}

export function countdown(resetAt: number | null, now: number, weekly: boolean): string {
  if (resetAt === null || resetAt <= now) return "Reset time N/A";
  const remaining = resetAt - now;
  if (!weekly) {
    const minutes = Math.ceil(remaining / 60_000);
    return `resets in ${Math.floor(minutes / 60)}h${minutes % 60}m`;
  }
  const hours = Math.floor(remaining / 3_600_000);
  return hours === 0 ? "resets in <1h" : `resets in ${Math.floor(hours / 24)}d${hours % 24}h`;
}
