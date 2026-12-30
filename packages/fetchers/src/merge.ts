import type { Job } from "@jobwatch/core";

export const CLOSE_AFTER_MISSES = 2; // closed after missing in N consecutive successful runs of that company
export const DROP_CLOSED_AFTER_DAYS = 30;

/**
 * Merge a company's freshly fetched jobs into the previous snapshot (PRD 7.2 step 5).
 * - only call this for companies whose fetch SUCCEEDED (status ok). Failed/empty/blocked companies keep prior jobs untouched.
 * - preserves firstSeenAt for known ids; new ids get `now`.
 * - jobs missing from the fresh fetch accumulate missedRuns and are marked closed at CLOSE_AFTER_MISSES.
 */
export function mergeCompanyJobs(prevJobs: Job[], fresh: Job[], now: string): Job[] {
  const prevById = new Map(prevJobs.map((j) => [j.id, j]));
  const freshIds = new Set<string>();
  const merged: Job[] = [];

  for (const j of fresh) {
    freshIds.add(j.id);
    const prev = prevById.get(j.id);
    merged.push({ ...j, ai: j.ai ?? prev?.ai, firstSeenAt: prev?.firstSeenAt ?? now, lastSeenAt: now, status: "open", missedRuns: 0 });
  }
  for (const prev of prevJobs) {
    if (freshIds.has(prev.id)) continue;
    const missed = (prev.missedRuns ?? 0) + 1;
    const closed = missed >= CLOSE_AFTER_MISSES;
    if (closed && prev.status === "closed" && olderThanDays(prev.lastSeenAt, now, DROP_CLOSED_AFTER_DAYS)) continue; // drop
    merged.push({ ...prev, missedRuns: missed, status: closed ? "closed" : prev.status });
  }
  return merged;
}

function olderThanDays(iso: string, nowIso: string, days: number): boolean {
  return new Date(nowIso).getTime() - new Date(iso).getTime() > days * 86_400_000;
}
