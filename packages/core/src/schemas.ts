import { z } from "zod";

/** See docs/PRD.md section 6 for the full data model. */

export const CompanyCategory = z.enum([
  "big-tech", "ai-lab", "large-product", "mid-size",
  "large-startup", "small-startup", "consulting", "india-product",
]);

export const SourceConfig = z.discriminatedUnion("type", [
  z.object({ type: z.literal("greenhouse"), board: z.string() }),
  z.object({ type: z.literal("lever"), company: z.string() }),
  z.object({ type: z.literal("ashby"), board: z.string() }),
  z.object({ type: z.literal("workable"), account: z.string() }),
  z.object({ type: z.literal("smartrecruiters"), company: z.string() }),
  z.object({
    type: z.literal("workday"), host: z.string(), tenant: z.string(), site: z.string(),
    /** Server-side search text to narrow big tenants (default "engineer"). */
    searchText: z.string().optional(),
  }),
  z.object({
    type: z.literal("eightfold"), host: z.string(), domain: z.string(),
    /** "apply" = /api/apply/v2/jobs, "pcsx" = /api/pcsx/search */
    api: z.enum(["apply", "pcsx"]).optional(),
  }),
  z.object({ type: z.literal("custom"), adapter: z.string() }),
  z.object({ type: z.literal("browser"), adapter: z.string() }),
  z.object({ type: z.literal("link-only"), reason: z.string().optional() }),
]);

export const Company = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  careerUrl: z.string().url(), // REQUIRED: link-first, fetch-optional
  searchUrlTemplate: z.string().optional(),
  website: z.string().url().optional(),
  logoUrl: z.string().url().optional(),
  category: CompanyCategory,
  tags: z.array(z.string()).default([]),
  hqCountry: z.string().optional(),
  source: SourceConfig,
});

export const RoleFamily = z.enum([
  "software-engineer", "ai-engineer", "applied-ai", "ml-engineer", "fullstack",
  "backend", "frontend", "mobile", "platform-infra", "data-engineer",
  "devops-sre", "security", "qa", "other",
]);

/** AI-extracted facts about a job (see packages/fetchers/src/enrich). Optional: only some jobs are enriched. */
export const JobAI = z.object({
  skills: z.array(z.string()),
  minYears: z.number().nullable(),
  maxYears: z.number().nullable(),
  seniority: z.enum(["intern", "entry", "mid", "senior", "staff-plus", "manager"]).nullable(),
  /** For remote roles: does "remote" include India? null when the text doesn't say. */
  remoteIncludesIndia: z.boolean().nullable(),
  summary: z.string(),
});

export const Job = z.object({
  id: z.string(), // `${companyId}:${sourceJobId}`, must be STABLE across runs
  companyId: z.string(),
  title: z.string(),
  url: z.string().url(),
  location: z.object({
    raw: z.string(),
    cities: z.array(z.string()),
    countries: z.array(z.string()),
    remote: z.enum(["remote", "hybrid", "onsite", "unknown"]),
  }),
  department: z.string().optional(),
  employmentType: z.enum(["full-time", "part-time", "contract", "internship", "unknown"]).optional(),
  seniority: z.enum(["intern", "entry", "mid", "senior", "staff-plus", "manager", "unknown"]).optional(),
  roleFamily: RoleFamily.optional(),
  postedAt: z.string().optional(),
  updatedAt: z.string().optional(),
  firstSeenAt: z.string(),
  lastSeenAt: z.string(),
  status: z.enum(["open", "closed"]),
  descriptionSnippet: z.string().optional(),
  hasDescription: z.boolean(),
  /** Remote role limited to a region that does not include India (e.g. "Remote, US only"). */
  remoteRestricted: z.boolean().optional(),
  /** Consecutive successful runs of this company in which the job was missing. */
  missedRuns: z.number().optional(),
  ai: JobAI.optional(),
  salary: z.object({
    min: z.number().optional(), max: z.number().optional(),
    currency: z.string().optional(), period: z.string().optional(),
  }).optional(),
});

export const JobDescription = z.object({ id: z.string(), html: z.string() });

export const CompanyHealth = z.object({
  companyId: z.string(),
  sourceType: z.string(),
  lastAttemptAt: z.string(),
  lastSuccessAt: z.string().optional(),
  lastStatus: z.enum(["ok", "empty", "error", "blocked", "skipped"]),
  jobCount: z.number(),
  rawCount: z.number().optional(),
  consecutiveFailures: z.number(),
  errorMessage: z.string().optional(),
  durationMs: z.number(),
});

export const JobsSnapshot = z.object({ generatedAt: z.string(), jobs: z.array(Job) });
export const CompaniesSnapshot = z.object({ generatedAt: z.string(), companies: z.array(Company) });
export const HealthReport = z.object({
  generatedAt: z.string(),
  runDurationMs: z.number(),
  companies: z.array(CompanyHealth),
  summary: z.object({
    ok: z.number(), empty: z.number(), error: z.number(), blocked: z.number(), linkOnly: z.number(),
  }),
});

export type Company = z.infer<typeof Company>;
export type CompanyCategory = z.infer<typeof CompanyCategory>;
export type SourceConfig = z.infer<typeof SourceConfig>;
export type Job = z.infer<typeof Job>;
export type JobAI = z.infer<typeof JobAI>;
export type JobDescription = z.infer<typeof JobDescription>;
export type RoleFamily = z.infer<typeof RoleFamily>;
export type CompanyHealth = z.infer<typeof CompanyHealth>;
export type JobsSnapshot = z.infer<typeof JobsSnapshot>;
export type CompaniesSnapshot = z.infer<typeof CompaniesSnapshot>;
export type HealthReport = z.infer<typeof HealthReport>;
