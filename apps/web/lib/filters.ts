import type { Job } from "@jobwatch/core";

export type Posted = "all" | "today" | "3d" | "7d" | "30d";
export type Sort = "newest" | "company" | "title" | "relevance";

export type Filters = {
  q: string;
  /** location chips; empty = all locations */
  loc: ("in" | "remote")[];
  companies: string[];
  categories: string[];
  roles: string[];
  seniority: string[];
  countries: string[];
  cities: string[];
  workMode: string[];
  employment: string[];
  /** AI-extracted tech stack; a job must have ALL selected skills */
  skills: string[];
  /** AI-extracted experience buckets */
  exp: string[];
  posted: Posted;
  sort: Sort;
};

export const DEFAULT_LOC: Filters["loc"] = ["in", "remote"]; // owner decision: India + Remote by default

const list = (p: URLSearchParams, k: string) => (p.get(k)?.split(",").filter(Boolean)) ?? [];

export function parseFilters(p: URLSearchParams): Filters {
  const locParam = p.get("loc");
  const loc: Filters["loc"] = locParam === null ? DEFAULT_LOC : locParam === "all" ? [] : (list(p, "loc").filter((x) => x === "in" || x === "remote") as Filters["loc"]);
  const q = p.get("q") ?? "";
  return {
    q, loc,
    companies: list(p, "company"), categories: list(p, "cat"), roles: list(p, "role"), seniority: list(p, "level"),
    countries: list(p, "country"), cities: list(p, "city"), workMode: list(p, "mode"), employment: list(p, "type"),
    skills: list(p, "skill"), exp: list(p, "exp"),
    posted: (p.get("posted") as Posted) ?? "all",
    sort: (p.get("sort") as Sort) ?? (q ? "relevance" : "newest"),
  };
}

export function serializeFilters(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  const sameAsDefault = f.loc.length === DEFAULT_LOC.length && DEFAULT_LOC.every((x) => f.loc.includes(x));
  if (!sameAsDefault) p.set("loc", f.loc.length ? f.loc.join(",") : "all");
  const put = (k: string, v: string[]) => v.length && p.set(k, v.join(","));
  put("company", f.companies); put("cat", f.categories); put("role", f.roles); put("level", f.seniority);
  put("country", f.countries); put("city", f.cities); put("mode", f.workMode); put("type", f.employment); put("skill", f.skills); put("exp", f.exp);
  if (f.posted !== "all") p.set("posted", f.posted);
  if (f.sort !== (f.q ? "relevance" : "newest")) p.set("sort", f.sort);
  return p.toString();
}

const DAY = 86_400_000;
const POSTED_MS: Record<Posted, number> = { all: Infinity, today: DAY, "3d": 3 * DAY, "7d": 7 * DAY, "30d": 30 * DAY };

/** Best date for a job. Jobs seen only in the initial seeding run with no postedAt have no reliable date. */
export function jobDate(j: Job, baseline: number): number | undefined {
  if (j.postedAt) return Date.parse(j.postedAt);
  const seen = Date.parse(j.firstSeenAt);
  return seen - baseline > 3_600_000 ? seen : undefined;
}

export function isNewJob(j: Job, baseline: number, generatedAt: number): boolean {
  const seen = Date.parse(j.firstSeenAt);
  return seen - baseline > 3_600_000 && generatedAt - seen < 36 * 3_600_000;
}

export function matchesLocation(j: Job, loc: Filters["loc"]): boolean {
  if (!loc.length) return true;
  const india = loc.includes("in") && j.location.countries.includes("IN");
  const remote = loc.includes("remote") && j.location.remote === "remote" && !j.remoteRestricted;
  return india || remote;
}

export const EXP_LABELS: Record<string, string> = { "0-2": "0-2 years", "3-5": "3-5 years", "6+": "6+ years" };

/** Experience bucket from the AI-extracted minimum years; undefined when the job has no AI data or states no number. */
export function expBucket(j: Job): string | undefined {
  const y = j.ai?.minYears;
  if (y === null || y === undefined) return undefined;
  return y <= 2 ? "0-2" : y <= 5 ? "3-5" : "6+";
}

/** Short "3-5 yrs" style label for badges. */
export function yearsLabel(j: Job): string | undefined {
  const a = j.ai?.minYears, b = j.ai?.maxYears;
  if (a === null || a === undefined) return undefined;
  return b && b !== a ? `${a}-${b} yrs` : `${a}+ yrs`;
}

const any = (sel: string[], v: string | undefined) => !sel.length || (v !== undefined && sel.includes(v));

export function applyFilters(jobs: Job[], f: Filters, o: { baseline: number; now: number; categoryOf: (companyId: string) => string | undefined }): Job[] {
  const maxAge = POSTED_MS[f.posted];
  return jobs.filter((j) => {
    if (j.status !== "open") return false;
    if (!matchesLocation(j, f.loc)) return false;
    if (!any(f.companies, j.companyId)) return false;
    if (f.categories.length && !any(f.categories, o.categoryOf(j.companyId))) return false;
    if (!any(f.roles, j.roleFamily)) return false;
    if (!any(f.seniority, j.seniority)) return false;
    if (!any(f.workMode, j.location.remote)) return false;
    if (!any(f.employment, j.employmentType)) return false;
    if (f.skills.length && !f.skills.every((s) => j.ai?.skills.includes(s))) return false;
    if (f.exp.length && !f.exp.includes(expBucket(j) ?? "")) return false;
    if (f.countries.length && !j.location.countries.some((c) => f.countries.includes(c))) return false;
    if (f.cities.length && !j.location.cities.some((c) => f.cities.includes(c))) return false;
    if (maxAge !== Infinity) {
      const d = jobDate(j, o.baseline);
      if (d === undefined || o.now - d > maxAge) return false;
    }
    return true;
  });
}

export function sortJobs(jobs: Job[], sort: Sort, o: { baseline: number; nameOf: (id: string) => string; rank?: Map<string, number> }): Job[] {
  const out = [...jobs];
  if (sort === "relevance" && o.rank) out.sort((a, b) => (o.rank!.get(b.id) ?? 0) - (o.rank!.get(a.id) ?? 0));
  else if (sort === "company") out.sort((a, b) => o.nameOf(a.companyId).localeCompare(o.nameOf(b.companyId)) || a.title.localeCompare(b.title));
  else if (sort === "title") out.sort((a, b) => a.title.localeCompare(b.title));
  else out.sort((a, b) => (jobDate(b, o.baseline) ?? 0) - (jobDate(a, o.baseline) ?? 0) || Date.parse(b.firstSeenAt) - Date.parse(a.firstSeenAt));
  return out;
}

export const ROLE_LABELS: Record<string, string> = {
  "software-engineer": "Software Engineer", "ai-engineer": "AI Engineer", "applied-ai": "Applied AI", "ml-engineer": "ML Engineer",
  fullstack: "Full-stack", backend: "Backend", frontend: "Frontend", mobile: "Mobile", "platform-infra": "Platform / Infra",
  "data-engineer": "Data Engineer", "devops-sre": "DevOps / SRE", security: "Security", qa: "QA / SDET", other: "Other",
};
export const SENIORITY_LABELS: Record<string, string> = {
  intern: "Intern", entry: "Entry / New grad", mid: "Mid", senior: "Senior", "staff-plus": "Staff+", manager: "Manager", unknown: "Unspecified",
};
export const CATEGORY_LABELS: Record<string, string> = {
  "big-tech": "Big Tech", "ai-lab": "AI Labs", "large-product": "Large product", "mid-size": "Mid-size", "large-startup": "Large startups",
  "small-startup": "Small startups", consulting: "Consulting / IT services", "india-product": "India product",
};
export const MODE_LABELS: Record<string, string> = { remote: "Remote", hybrid: "Hybrid", onsite: "Onsite", unknown: "Unknown" };
export const EMPLOYMENT_LABELS: Record<string, string> = { "full-time": "Full-time", "part-time": "Part-time", contract: "Contract", internship: "Internship", unknown: "Unspecified" };
export const POSTED_LABELS: Record<Posted, string> = { all: "Any time", today: "Today", "3d": "Last 3 days", "7d": "Last 7 days", "30d": "Last 30 days" };
export const COUNTRY_LABELS: Record<string, string> = {
  IN: "India", US: "United States", GB: "United Kingdom", CA: "Canada", DE: "Germany", FR: "France", IE: "Ireland", NL: "Netherlands",
  ES: "Spain", PL: "Poland", SE: "Sweden", CH: "Switzerland", SG: "Singapore", AU: "Australia", JP: "Japan", IL: "Israel", BR: "Brazil",
  MX: "Mexico", CN: "China", AE: "UAE", PT: "Portugal", IT: "Italy",
};

export function relativeTime(ts: number, now: number): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  const d = Math.round(s / 86400);
  if (d < 30) return `${d}d ago`;
  return `${Math.round(d / 30)}mo ago`;
}

export type RecentWindow = "24h" | "3d" | "7d";
export const RECENT_WINDOWS: Record<RecentWindow, { label: string; ms: number }> = {
  "24h": { label: "Last 24 hours", ms: DAY },
  "3d": { label: "Last 3 days", ms: 3 * DAY },
  "7d": { label: "Last 7 days", ms: 7 * DAY },
};

/** Open jobs whose best date falls inside the window (dated jobs only; undated seed-run jobs never count as fresh). */
export function recentJobs(jobs: Job[], windowMs: number, baseline: number, now: number): { job: Job; date: number }[] {
  const out: { job: Job; date: number }[] = [];
  for (const job of jobs) {
    if (job.status !== "open") continue;
    const date = jobDate(job, baseline);
    if (date === undefined || date > now + 3_600_000 || now - date > windowMs) continue;
    out.push({ job, date });
  }
  return out.sort((a, b) => b.date - a.date);
}

const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** "Today", "Yesterday", then e.g. "Sat, 26 Dec" (local time). */
export function dayLabel(ts: number, now: number): string {
  const diff = Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Date(ts).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export function groupByDay<T extends { date: number }>(items: T[], now: number): { label: string; items: T[] }[] {
  const groups: { label: string; items: T[] }[] = [];
  for (const it of items) {
    const label = dayLabel(it.date, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(it);
    else groups.push({ label, items: [it] });
  }
  return groups;
}
