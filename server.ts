import { defineFacet, sleep } from "@earendil-works/pi-roam/v1";
import { admitOwner } from "@earendil-works/pi-roam/v1/server";
import { readCodex } from "./codex.ts";
import { CodexReading } from "./contract.ts";
import type { Reading } from "./quota.ts";

export default defineFacet((host) => {
  host.serve(CodexReading, (_params, _principal, _admitted, self) => {
    const value = self.writable<Reading | null>(null);
    self.onLive(async (ctx) => {
      while (!ctx.abortSignal?.aborted) {
        const reading = await readCodex(ctx.abortSignal).catch(() => null);
        if (ctx.abortSignal?.aborted) return;
        value.set(reading);
        const now = Date.now();
        const next = Math.min(120_000, ...[reading?.short, reading?.weekly].flatMap((window) =>
          window?.resetAt && window.resetAt > now ? [window.resetAt - now + 1000] : [],
        ));
        await sleep(Math.max(5000, next), ctx);
      }
    });
    return { reading: self.derive([value], ([reading]) => reading) };
  }, { admit: admitOwner });
});
