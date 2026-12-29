import type { Company, SourceConfig } from "@jobwatch/core";

/** Raw job as returned by an adapter, before normalization (PRD 7.1). */
export type RawJob = {
  sourceJobId: string;
  title: string;
  url: string;
  locationRaw: string;
  /** Extra location strings (secondary locations) */
  locationsExtra?: string[];
  department?: string;
  postedAt?: string;
  updatedAt?: string;
  employmentType?: string;
  /** Source says the role is remote (true) / onsite (false) / unknown (undefined) */
  isRemote?: boolean;
  descriptionHtml?: string;
};

export type FetchContext = {
  userAgent: string;
  timeoutMs: number;
  fetch: typeof fetch;
};

export interface Adapter<C extends SourceConfig = SourceConfig> {
  type: string;
  fetchJobs(company: Company, source: C, ctx: FetchContext): Promise<RawJob[]>;
}
