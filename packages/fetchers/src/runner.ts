import pLimit from "p-limit";
import { companies as registry } from "@jobwatch/companies";
import type { Company, CompanyHealth, HealthReport, Job, JobDescription } from "@jobwatch/core";
import { resolveAdapter } from "./adapters";
import { BlockedError } from "./http";
import { mergeCompanyJobs } from "./merge";
import { normalizeJob, type FilterMode } from "./normalize";
import type { PrevSnapshot } from "./sinks/json";
import type { FetchContext } from "./types";
import { enrichJobs, type EnrichStats, type Extractor } from "./enrich";

const ctx: FetchContext = { userAgent: "jobwatch (personal, once-daily)", timeoutMs: 90_000, fetch };

export type RunOptions = {
  companies?: Company[];
  prev: PrevSnapshot;
  mode?: FilterMode;
  concurrency?: number;
  onProgress?: (h: CompanyHealth) => void;
  /** Optional AI enrichment of priority (India / remote) jobs. */
  enrich?: { extractor: Extractor; limit?: number; concurrency?: number; log?: (m: string) => void };
};

export type RunResult = {
  jobs: Job[];
  descriptions: JobDescription[];
  health: HealthReport;
  failureRate: number;
  enrichStats?: EnrichStats;
};

export async function run(opts: RunOptions): Promise<RunResult> {
  const startedAt = Date.now();
  const now = new Date().toISOString();
  const list = opts.companies ?? registry;
  const limit = pLimit(opts.concurrency ?? 4);
  const prevByCompany = new Map<string, Job[]>();
  for (const j of opts.prev.jobs) prevByCompany.set(j.companyId, [...(prevByCompany.get(j.companyId) ?? []), j]);
  const prevHealth = new Map(opts.prev.health.map((h) => [h.companyId, h]));

  const freshJobs = new Map<string, Job[]>();
  const descById = new Map<string, JobDescription>();
  const succeeded = new Set<string>();

  const health = await Promise.all(list.map((company) => limit(async (): Promise<CompanyHealth> => {
    const t0 = Date.now();
    const prev = prevHealth.get(company.id);
    const base = { companyId: company.id, sourceType: company.source.type, lastAttemptAt: now };
    const adapter = resolveAdapter(company.source as any);
    let h: CompanyHealth;
    if (!adapter || company.source.type === "link-only") {
      h = { ...base, lastStatus: "skipped", jobCount: 0, consecutiveFailures: 0, durationMs: 0 };
    } else {
      try {
        const raw = await adapter.fetchJobs(company, company.source, ctx);
        const normalized = raw.map((r) => normalizeJob(company, r, now, opts.mode)).filter((n): n is NonNullable<typeof n> => !!n);
        if (raw.length === 0) {
          // Suspicious: do not touch previous jobs (PRD 6.3)
          h = { ...base, lastStatus: "empty", rawCount: 0, jobCount: 0, lastSuccessAt: prev?.lastSuccessAt, consecutiveFailures: (prev?.consecutiveFailures ?? 0) + 1, durationMs: Date.now() - t0 };
        } else {
          const byId = new Map(normalized.map((n) => [n.job.id, n]));
          freshJobs.set(company.id, [...byId.values()].map((n) => n.job));
          for (const n of byId.values()) if (n.description) descById.set(n.job.id, n.description);
          succeeded.add(company.id);
          h = { ...base, lastStatus: "ok", rawCount: raw.length, jobCount: byId.size, lastSuccessAt: now, consecutiveFailures: 0, durationMs: Date.now() - t0 };
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        h = {
          ...base, lastStatus: e instanceof BlockedError ? "blocked" : "error", jobCount: 0, lastSuccessAt: prev?.lastSuccessAt,
          consecutiveFailures: (prev?.consecutiveFailures ?? 0) + 1, errorMessage: msg.slice(0, 200), durationMs: Date.now() - t0,
        };
      }
    }
    opts.onProgress?.(h);
    return h;
  })));

  // Merge: succeeded companies get merge semantics; everyone else keeps previous jobs untouched
  const jobs: Job[] = [];
  for (const company of list) {
    const prevJobs = prevByCompany.get(company.id) ?? [];
    jobs.push(...(succeeded.has(company.id) ? mergeCompanyJobs(prevJobs, freshJobs.get(company.id) ?? [], now) : prevJobs));
  }
  // keep jobs of companies no longer in the registry? No: registry is the source of truth.

  // descriptions only for jobs still open that we have fresh text for
  const jobIds = new Set(jobs.filter((j) => j.status === "open").map((j) => j.id));
  const prevDescJobs = jobs.filter((j) => j.hasDescription && !descById.has(j.id) && jobIds.has(j.id));
  // jobs whose company wasn't refreshed this run keep hasDescription; their files stay (sink prunes only unknown ids)
  const keepIds = new Set([...descById.keys(), ...prevDescJobs.map((j) => j.id)]);
  const descriptions = [...descById.values()].filter((d) => keepIds.has(d.id));

  let enrichedJobs = jobs;
  let enrichStats: EnrichStats | undefined;
  if (opts.enrich) {
    const r = await enrichJobs(jobs, {
      ...opts.enrich,
      descriptions: new Map([...descById].map(([id, d]) => [id, d.html])),
      companies: new Map(list.map((c) => [c.id, c])),
    });
    enrichedJobs = r.jobs;
    enrichStats = r.stats;
  }

  const counts = { ok: 0, empty: 0, error: 0, blocked: 0, linkOnly: 0 };
  for (const h of health) {
    if (h.lastStatus === "ok") counts.ok++;
    else if (h.lastStatus === "empty") counts.empty++;
    else if (h.lastStatus === "error") counts.error++;
    else if (h.lastStatus === "blocked") counts.blocked++;
    else counts.linkOnly++;
  }
  const attempted = counts.ok + counts.empty + counts.error + counts.blocked;
  const failureRate = attempted ? (counts.error + counts.blocked + counts.empty) / attempted : 0;

  return {
    jobs: enrichedJobs, descriptions, failureRate, enrichStats,
    health: { generatedAt: now, runDurationMs: Date.now() - startedAt, companies: health, summary: counts },
  };
}
