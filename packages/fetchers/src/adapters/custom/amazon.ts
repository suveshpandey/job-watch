import { z } from "zod";
import type { Company, SourceConfig } from "@jobwatch/core";
import { getJson } from "../../http";
import type { Adapter, FetchContext, RawJob } from "../../types";

// Undocumented but long-stable JSON endpoint behind amazon.jobs search.
export const AmazonResponse = z.object({
  hits: z.number().optional(),
  jobs: z.array(z.object({
    id_icims: z.string().optional(),
    id: z.string().optional(),
    title: z.string(),
    job_path: z.string(),
    location: z.string().nullish(),
    normalized_location: z.string().nullish(),
    job_category: z.string().nullish(),
    description: z.string().nullish(),
    basic_qualifications: z.string().nullish(),
    posted_date: z.string().nullish(),
  })).default([]),
});

const QUERIES = ["software development engineer", "software engineer", "machine learning engineer", "applied scientist"];
const PAGE = 100;
const MAX_PAGES_PER_QUERY = 3;

export function mapAmazon(data: unknown): RawJob[] {
  return AmazonResponse.parse(data).jobs.map((j) => ({
    sourceJobId: j.id_icims ?? j.id ?? j.job_path,
    title: j.title,
    url: `https://www.amazon.jobs${j.job_path}`,
    locationRaw: j.normalized_location ?? j.location ?? "",
    department: j.job_category ?? undefined,
    postedAt: j.posted_date ? safeDate(j.posted_date) : undefined,
    descriptionHtml: [j.description, j.basic_qualifications].filter(Boolean).join("<br/>"),
  }));
}

function safeDate(s: string): string | undefined {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

async function fetchQuery(q: string, extra: string, ctx: FetchContext): Promise<RawJob[]> {
  const out: RawJob[] = [];
  for (let page = 0; page < MAX_PAGES_PER_QUERY; page++) {
    const url = `https://www.amazon.jobs/en/search.json?base_query=${encodeURIComponent(q)}&result_limit=${PAGE}&offset=${page * PAGE}&sort=recent${extra}`;
    const jobs = mapAmazon(await getJson(url, ctx, { minGapMs: 500 }));
    out.push(...jobs);
    if (jobs.length < PAGE) break;
  }
  return out;
}

/** India-targeted queries first (owner priority), then global most-recent. Deduped by id. */
export const amazon: Adapter<Extract<SourceConfig, { type: "custom" }>> = {
  type: "custom",
  async fetchJobs(_c: Company, _s, ctx) {
    const byId = new Map<string, RawJob>();
    for (const q of QUERIES) {
      for (const j of await fetchQuery(q, "&country%5B%5D=IND", ctx)) byId.set(j.sourceJobId, j);
    }
    for (const j of await fetchQuery("software development engineer", "", ctx)) byId.set(j.sourceJobId, j);
    return [...byId.values()];
  },
};
