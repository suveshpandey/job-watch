import { z } from "zod";
import type { SourceConfig } from "@jobwatch/core";
import { getJson } from "../http";
import type { Adapter, RawJob } from "../types";

export const AshbyResponse = z.object({
  jobs: z.array(z.object({
    id: z.string(),
    title: z.string(),
    jobUrl: z.string(),
    location: z.string().nullish(),
    secondaryLocations: z.array(z.object({ location: z.string().nullish() })).nullish(),
    department: z.string().nullish(),
    team: z.string().nullish(),
    isRemote: z.boolean().nullish(),
    workplaceType: z.string().nullish(),
    employmentType: z.string().nullish(),
    publishedAt: z.string().nullish(),
    descriptionHtml: z.string().nullish(),
    isListed: z.boolean().optional(),
  })),
});

type Src = Extract<SourceConfig, { type: "ashby" }>;

export function mapAshby(data: unknown): RawJob[] {
  return AshbyResponse.parse(data).jobs
    .filter((j) => j.isListed !== false)
    .map((j) => ({
      sourceJobId: j.id,
      title: j.title,
      url: j.jobUrl,
      locationRaw: j.location ?? "",
      locationsExtra: (j.secondaryLocations ?? []).map((l) => l.location ?? "").filter(Boolean),
      department: j.department ?? j.team ?? undefined,
      employmentType: j.employmentType ?? undefined,
      postedAt: j.publishedAt ?? undefined,
      isRemote: j.isRemote ?? (j.workplaceType === "Remote" ? true : undefined),
      descriptionHtml: j.descriptionHtml ?? undefined,
    }));
}

export const ashby: Adapter<Src> = {
  type: "ashby",
  async fetchJobs(_c, source, ctx) {
    return mapAshby(await getJson(`https://api.ashbyhq.com/posting-api/job-board/${source.board}`, ctx));
  },
};
