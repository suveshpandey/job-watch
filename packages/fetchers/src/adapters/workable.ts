import { z } from "zod";
import type { SourceConfig } from "@jobwatch/core";
import { getJson } from "../http";
import type { Adapter, RawJob } from "../types";

export const WorkableResponse = z.object({
  jobs: z.array(z.object({
    title: z.string(),
    shortcode: z.string(),
    url: z.string().optional(),
    shortlink: z.string().optional(),
    city: z.string().nullish(),
    state: z.string().nullish(),
    country: z.string().nullish(),
    department: z.string().nullish(),
    description: z.string().nullish(),
    published_on: z.string().nullish(),
    telecommuting: z.boolean().nullish(),
    employment_type: z.string().nullish(),
  })),
});

type Src = Extract<SourceConfig, { type: "workable" }>;

export function mapWorkable(data: unknown): RawJob[] {
  return WorkableResponse.parse(data).jobs.map((j) => ({
    sourceJobId: j.shortcode,
    title: j.title,
    url: j.url ?? j.shortlink ?? "",
    locationRaw: [j.city, j.state, j.country].filter(Boolean).join(", "),
    department: j.department ?? undefined,
    employmentType: j.employment_type ?? undefined,
    postedAt: j.published_on ?? undefined,
    isRemote: j.telecommuting ? true : undefined,
    descriptionHtml: j.description ?? undefined,
  })).filter((j) => j.url);
}

export const workable: Adapter<Src> = {
  type: "workable",
  async fetchJobs(_c, source, ctx) {
    return mapWorkable(await getJson(`https://apply.workable.com/api/v1/widget/accounts/${source.account}?details=true`, ctx));
  },
};
