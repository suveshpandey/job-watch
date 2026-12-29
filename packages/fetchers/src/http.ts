import type { FetchContext } from "./types";

const lastHit = new Map<string, number>();
const hostChain = new Map<string, Promise<void>>();

/** Serialize + space out requests per host (PRD 7.2: polite fetching). */
async function throttle(host: string, minGapMs: number) {
  const prev = hostChain.get(host) ?? Promise.resolve();
  const next = prev.then(async () => {
    const wait = (lastHit.get(host) ?? 0) + minGapMs - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastHit.set(host, Date.now());
  });
  hostChain.set(host, next.catch(() => {}));
  return next;
}

export class BlockedError extends Error {}

export type HttpOptions = { method?: "GET" | "POST"; body?: unknown; headers?: Record<string, string>; minGapMs?: number };

/** fetch + JSON with timeout, per-host throttle, 2 retries on 5xx/network. 403/429 => BlockedError (no retry). */
export async function getJson(url: string, ctx: FetchContext, opts: HttpOptions = {}): Promise<unknown> {
  const host = new URL(url).host;
  let lastErr: unknown;
  let rateLimited = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    await throttle(host, opts.minGapMs ?? 300);
    try {
      const res = await ctx.fetch(url, {
        method: opts.method ?? "GET",
        headers: {
          "User-Agent": ctx.userAgent,
          Accept: "application/json",
          ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...opts.headers,
        },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: AbortSignal.timeout(ctx.timeoutMs),
      });
      if (res.status === 429 && !rateLimited) {
        // polite single backoff on 429 (honour Retry-After, max 20s), then treat as blocked if it persists
        rateLimited = true;
        const wait = Math.min(Number(res.headers.get("retry-after")) || 8, 20) * 1000;
        await new Promise((r) => setTimeout(r, wait));
        attempt--;
        continue;
      }
      if (res.status === 403 || res.status === 429) throw new BlockedError(`blocked:${res.status}`);
      if (res.status >= 500) throw new Error(`http:${res.status}`);
      if (!res.ok) throw new NoRetryError(`http:${res.status}`);
      return await res.json();
    } catch (e) {
      if (e instanceof BlockedError || e instanceof NoRetryError) throw e;
      lastErr = e;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
class NoRetryError extends Error {}
