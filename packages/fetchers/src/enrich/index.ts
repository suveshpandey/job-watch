import pLimit from "p-limit";
import type { Company, Job } from "@jobwatch/core";
import { htmlToText } from "../normalize";
import type { Extractor, Usage } from "./extractor";

export * from "./extractor";
export * from "./skills";

/** Jobs the owner will actually look at: India, or remote roles that are not region-limited (the web app's default view). */
export function isPriorityJob(j: Job): boolean {
  if (j.status !== "open") return false;
  return j.location.countries.includes("IN") || (j.location.remote === "remote" && !j.remoteRestricted);
}

const MAX_CHARS = 6000; // ~1.5k tokens: enough for responsibilities + requirements

export type EnrichOptions = {
  extractor: Extractor;
  /** Hard cap on jobs sent to the model per run (cost guard). */
  limit?: number;
  concurrency?: number;
  descriptions: Map<string, string>; // job id -> sanitized html
  companies: Map<string, Company>;
  log?: (msg: string) => void;
};

export type EnrichStats = { attempted: number; enriched: number; failed: number; skippedOverLimit: number; usage: Usage };

/**
 * Adds `ai` facts to priority jobs that don't have them yet (PRD 16). Never throws: a failed job is simply left un-enriched.
 * Also fills regex gaps: unknown seniority, and the remote-includes-India flag.
 */
export async function enrichJobs(jobs: Job[], o: EnrichOptions): Promise<{ jobs: Job[]; stats: EnrichStats }> {
  const targets = jobs.filter((j) => !j.ai && isPriorityJob(j) && j.hasDescription && o.descriptions.has(j.id));
  const limit = o.limit ?? 400;
  const batch = targets.slice(0, limit);
  const stats: EnrichStats = { attempted: batch.length, enriched: 0, failed: 0, skippedOverLimit: targets.length - batch.length, usage: { inputTokens: 0, outputTokens: 0 } };
  const results = new Map<string, Job>();
  const pool = pLimit(o.concurrency ?? 4);

  await Promise.all(batch.map((job) => pool(async () => {
    try {
      const text = htmlToText(o.descriptions.get(job.id)!).slice(0, MAX_CHARS);
      const { ai, usage } = await o.extractor.extract({
        title: job.title, company: o.companies.get(job.companyId)?.name ?? job.companyId, location: job.location.raw, text,
      });
      stats.usage.inputTokens += usage.inputTokens;
      stats.usage.outputTokens += usage.outputTokens;
      stats.enriched++;
      results.set(job.id, applyAi(job, ai));
    } catch (e) {
      stats.failed++;
      o.log?.(`enrich failed for ${job.id}: ${e instanceof Error ? e.message.slice(0, 120) : String(e)}`);
    }
  })));

  return { jobs: jobs.map((j) => results.get(j.id) ?? j), stats };
}

export function applyAi(job: Job, ai: NonNullable<Job["ai"]>): Job {
  const out: Job = { ...job, ai };
  if ((!job.seniority || job.seniority === "unknown") && ai.seniority) out.seniority = ai.seniority;
  if (job.location.remote === "remote" && ai.remoteIncludesIndia !== null) out.remoteRestricted = !ai.remoteIncludesIndia;
  return out;
}

/** Rough list-price estimate for the run summary. Prices are per 1M tokens and only an estimate. */
export function estimateCostUSD(u: Usage, perMIn = 0.1, perMOut = 0.5): number {
  return (u.inputTokens * perMIn + u.outputTokens * perMOut) / 1_000_000;
}
