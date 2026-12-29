import { z } from "zod";
import type { SourceConfig } from "@jobwatch/core";
import { getJson } from "../http";
import type { Adapter, RawJob } from "../types";

export const LeverResponse = z.array(z.object({
  id: z.string(),
  text: z.string(),
  hostedUrl: z.string(),
  createdAt: z.number().optional(),
  description: z.string().optional(),
  workplaceType: z.string().optional(),
  categories: z.object({
    location: z.string().nullish(),
    allLocations: z.array(z.string()).nullish(),
    department: z.string().nullish(),
    team: z.string().nullish(),
    commitment: z.string().nullish(),
  }).optional(),
}));

type Src = Extract<SourceConfig, { type: "lever" }>;

export function mapLever(data: unknown): RawJob[] {
  return LeverResponse.parse(data).map((j) => ({
    sourceJobId: j.id,
    title: j.text,
    url: j.hostedUrl,
    locationRaw: j.categories?.location ?? "",
    locationsExtra: j.categories?.allLocations ?? undefined,
    department: j.categories?.department ?? j.categories?.team ?? undefined,
    employmentType: j.categories?.commitment ?? undefined,
    postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
    isRemote: j.workplaceType === "remote" ? true : undefined,
    descriptionHtml: j.description,
  }));
}

export const lever: Adapter<Src> = {
  type: "lever",
  async fetchJobs(_c, source, ctx) {
    return mapLever(await getJson(`https://api.lever.co/v0/postings/${source.company}?mode=json`, ctx));
  },
};
