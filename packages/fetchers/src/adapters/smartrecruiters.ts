import { z } from "zod";
import type { SourceConfig } from "@jobwatch/core";
import { getJson } from "../http";
import type { Adapter, RawJob } from "../types";

export const SmartRecruitersResponse = z.object({
  totalFound: z.number(),
  content: z.array(z.object({
    id: z.string(),
    name: z.string(),
    releasedDate: z.string().optional(),
    location: z.object({
      city: z.string().nullish(), region: z.string().nullish(), country: z.string().nullish(), remote: z.boolean().nullish(),
    }).optional(),
    department: z.object({ label: z.string().nullish() }).nullish(),
    typeOfEmployment: z.object({ label: z.string().nullish() }).nullish(),
  })),
});

type Src = Extract<SourceConfig, { type: "smartrecruiters" }>;
const PAGE = 100;
const MAX_PAGES = 10;

export function mapSmartRecruiters(data: unknown, company: string): { jobs: RawJob[]; total: number } {
  const d = SmartRecruitersResponse.parse(data);
  return {
    total: d.totalFound,
    jobs: d.content.map((j) => ({
      sourceJobId: j.id,
      title: j.name,
      url: `https://jobs.smartrecruiters.com/${company}/${j.id}`,
      locationRaw: [j.location?.city, j.location?.region, j.location?.country?.toUpperCase()].filter(Boolean).join(", "),
      department: j.department?.label ?? undefined,
      employmentType: j.typeOfEmployment?.label ?? undefined,
      postedAt: j.releasedDate,
      isRemote: j.location?.remote ? true : undefined,
    })),
  };
}

/** Listing only (descriptions would need one extra request per job, so hasDescription=false). */
export const smartrecruiters: Adapter<Src> = {
  type: "smartrecruiters",
  async fetchJobs(_c, source, ctx) {
    const all: RawJob[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const data = await getJson(`https://api.smartrecruiters.com/v1/companies/${source.company}/postings?limit=${PAGE}&offset=${page * PAGE}`, ctx);
      const { jobs, total } = mapSmartRecruiters(data, source.company);
      all.push(...jobs);
      if (jobs.length < PAGE || all.length >= total) break;
    }
    return all;
  },
};
