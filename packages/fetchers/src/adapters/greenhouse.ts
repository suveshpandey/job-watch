import { z } from "zod";
import type { SourceConfig } from "@jobwatch/core";
import { getJson } from "../http";
import type { Adapter, RawJob } from "../types";

export const GreenhouseResponse = z.object({
  jobs: z.array(z.object({
    id: z.number(),
    title: z.string(),
    absolute_url: z.string(),
    updated_at: z.string().optional(),
    first_published: z.string().optional(),
    location: z.object({ name: z.string() }).nullish(),
    content: z.string().optional(),
    departments: z.array(z.object({ name: z.string() })).optional(),
  })),
});

type Src = Extract<SourceConfig, { type: "greenhouse" }>;

export function mapGreenhouse(data: unknown): RawJob[] {
  return GreenhouseResponse.parse(data).jobs.map((j) => ({
    sourceJobId: String(j.id),
    title: j.title,
    url: j.absolute_url,
    locationRaw: j.location?.name ?? "",
    department: j.departments?.[0]?.name,
    postedAt: j.first_published,
    updatedAt: j.updated_at,
    descriptionHtml: j.content,
  }));
}

export const greenhouse: Adapter<Src> = {
  type: "greenhouse",
  async fetchJobs(_c, source, ctx) {
    return mapGreenhouse(await getJson(`https://boards-api.greenhouse.io/v1/boards/${source.board}/jobs?content=true`, ctx));
  },
};
