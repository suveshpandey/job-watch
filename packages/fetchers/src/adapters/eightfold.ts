import { z } from "zod";
import type { SourceConfig } from "@jobwatch/core";
import { getJson } from "../http";
import type { Adapter, RawJob } from "../types";

// Eightfold "apply" API (e.g. explore.jobs.netflix.net). Positions carry location(s), department, t_create, canonicalPositionUrl.
export const EightfoldResponse = z.object({
  count: z.number().optional(),
  positions: z.array(z.object({
    id: z.union([z.number(), z.string()]),
    name: z.string(),
    location: z.string().nullish(),
    locations: z.array(z.string()).nullish(),
    department: z.string().nullish(),
    t_create: z.number().nullish(),
    canonicalPositionUrl: z.string().nullish(),
    job_description: z.string().nullish(),
    work_location_option: z.string().nullish(),
  })).default([]),
});

type Src = Extract<SourceConfig, { type: "eightfold" }>;
const PAGE = 10; // Eightfold caps page size
const MAX_PAGES = 60;
const QUERY = "engineer";

export function mapEightfold(data: unknown, source: Src): { jobs: RawJob[]; total: number } {
  const d = EightfoldResponse.parse(data);
  return {
    total: d.count ?? 0,
    jobs: d.positions.map((p) => ({
      sourceJobId: String(p.id),
      title: p.name,
      url: p.canonicalPositionUrl ?? `https://${source.host}/careers/job/${p.id}`,
      locationRaw: p.location ?? p.locations?.[0] ?? "",
      locationsExtra: p.locations ?? undefined,
      department: p.department ?? undefined,
      postedAt: p.t_create ? new Date(p.t_create * 1000).toISOString() : undefined,
      isRemote: /remote/i.test(p.work_location_option ?? "") ? true : undefined,
      descriptionHtml: p.job_description ?? undefined,
    })),
  };
}

export const eightfold: Adapter<Src> = {
  type: "eightfold",
  async fetchJobs(_c, source, ctx) {
    const all: RawJob[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = `https://${source.host}/api/apply/v2/jobs?domain=${encodeURIComponent(source.domain)}&start=${page * PAGE}&num=${PAGE}&query=${QUERY}`;
      const { jobs, total } = mapEightfold(await getJson(url, ctx, { minGapMs: 1500 }), source);
      all.push(...jobs);
      if (jobs.length < PAGE || all.length >= total) break;
    }
    return all;
  },
};
