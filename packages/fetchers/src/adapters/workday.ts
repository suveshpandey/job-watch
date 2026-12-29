import { z } from "zod";
import type { SourceConfig } from "@jobwatch/core";
import { getJson } from "../http";
import type { Adapter, RawJob } from "../types";

export const WorkdayResponse = z.object({
  total: z.number().optional(),
  jobPostings: z.array(z.object({
    title: z.string(),
    externalPath: z.string(),
    locationsText: z.string().optional(),
    postedOn: z.string().optional(),
    bulletFields: z.array(z.string()).optional(),
  })).default([]),
});

type Src = Extract<SourceConfig, { type: "workday" }>;
const PAGE = 20; // Workday rejects larger limits
const MAX_PAGES = 40; // cap: 800 jobs per company per run

export function mapWorkday(data: unknown, source: Src): { jobs: RawJob[]; total: number } {
  const d = WorkdayResponse.parse(data);
  return {
    total: d.total ?? 0,
    jobs: d.jobPostings.map((j) => ({
      sourceJobId: j.bulletFields?.[0] ?? j.externalPath,
      title: j.title,
      url: `https://${source.host}/en-US/${source.site}${j.externalPath}`,
      locationRaw: j.locationsText ?? "",
      // "Posted Today" / "Posted 3 Days Ago" is relative; firstSeenAt covers freshness, so no postedAt here.
    })),
  };
}

/** Listing only; descriptions need one extra request per job, so hasDescription=false. */
export const workday: Adapter<Src> = {
  type: "workday",
  async fetchJobs(_c, source, ctx) {
    const all: RawJob[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const data = await getJson(`https://${source.host}/wday/cxs/${source.tenant}/${source.site}/jobs`, ctx, {
        method: "POST",
        body: { appliedFacets: {}, limit: PAGE, offset: page * PAGE, searchText: source.searchText ?? "engineer" },
        minGapMs: 400,
      });
      const { jobs, total } = mapWorkday(data, source);
      all.push(...jobs);
      if (jobs.length < PAGE || all.length >= total) break;
    }
    return all;
  },
};
