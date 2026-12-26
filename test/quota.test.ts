import assert from "node:assert/strict";
import test from "node:test";
import { countdown, parseQuota } from "../quota.ts";
import { readCodex } from "../codex.ts";

const now = 1_780_000_000_000;
const sample = (usedPercent: number, windowDurationMins: number, resetsAt: number | null = 1_780_001_000) =>
  ({ usedPercent, windowDurationMins, resetsAt });

test("uses the Codex bucket and matches windows by duration, not order", () => {
  assert.deepEqual(parseQuota({
    rateLimits: { limitId: "different", primary: sample(77, 300) },
    rateLimitsByLimitId: { codex: { primary: sample(58, 10080), secondary: sample(24, 300) } },
  }, now), { short: { left: 76, resetAt: now + 1_000_000 }, weekly: { left: 42, resetAt: now + 1_000_000 } });
});

test("missing, invalid and expired readings are N/A, not full quota", () => {
  assert.equal(parseQuota({}, now), null);
  assert.equal(parseQuota({ rateLimits: { limitId: "spark", primary: sample(10, 300) } }, now), null);
  assert.equal(parseQuota({ rateLimits: { primary: sample(-1, 300), secondary: sample(1, 30) } }, now), null);
  assert.deepEqual(parseQuota({ rateLimits: { primary: sample(1, 300, now / 1000), secondary: sample(100, 10080, null) } }, now),
    { short: null, weekly: { left: 0, resetAt: null } });
});

test("formats the short and weekly reset countdowns", () => {
  assert.equal(countdown(now + 10_920_000, now, false), "resets in 3h2m");
  assert.equal(countdown(now + 6 * 86_400_000 + 3 * 3_600_000, now, true), "resets in 6d3h");
  assert.equal(countdown(now + 20_000, now, false), "resets in 0h1m");
  assert.equal(countdown(now + 20_000, now, true), "resets in <1h");
  assert.equal(countdown(null, now, true), "Reset time N/A");
});

test("missing CLI or cancellation results in N/A", async () => {
  assert.equal(await readCodex(undefined, "/nonexistent/codex"), null);
  assert.equal(await readCodex(AbortSignal.abort()), null);
});
