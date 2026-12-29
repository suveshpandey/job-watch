import type { Company, Job, JobDescription } from "@jobwatch/core";
import type { RawJob } from "../types";
import { parseLocation } from "./location";
import { classifyRole, detectEmployment, detectSeniority } from "./role";
import { sanitizeDescription, snippet } from "./text";

export type FilterMode = "swe" | "all";

export type Normalized = { job: Job; description?: JobDescription };

function iso(s: string | undefined): string | undefined {
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** RawJob -> Job (or null if filtered out). firstSeenAt/lastSeenAt are set by the merge step; "now" placeholder here. */
export function normalizeJob(company: Company, raw: RawJob, now: string, mode: FilterMode = "swe"): Normalized | null {
  const role = classifyRole(raw.title, raw.department);
  if (mode === "swe" && !role.include) return null;
  if (!raw.url || !raw.title) return null;

  const loc = parseLocation(raw.locationRaw, raw.locationsExtra, raw.isRemote);
  const html = raw.descriptionHtml ? sanitizeDescription(raw.descriptionHtml) : "";
  const id = `${company.id}:${raw.sourceJobId}`;
  const seniority = detectSeniority(raw.title);
  const employment = detectEmployment(raw.employmentType, raw.title);

  const job: Job = {
    id,
    companyId: company.id,
    title: raw.title.trim(),
    url: raw.url,
    location: { raw: loc.raw, cities: loc.cities, countries: loc.countries, remote: loc.remote },
    remoteRestricted: loc.remote === "remote" ? loc.remoteRestricted : undefined,
    department: raw.department,
    employmentType: employment,
    seniority,
    roleFamily: role.family,
    postedAt: iso(raw.postedAt),
    updatedAt: iso(raw.updatedAt),
    firstSeenAt: now,
    lastSeenAt: now,
    status: "open",
    // Snippet is only kept when no full description is stored: keeps jobs.json small (PRD 7.4 budget).
    descriptionSnippet: html ? undefined : snippet(raw.descriptionHtml),
    hasDescription: html.length > 0,
    missedRuns: 0,
  };
  return { job, description: html ? { id, html } : undefined };
}

export * from "./role";
export * from "./location";
export * from "./text";
