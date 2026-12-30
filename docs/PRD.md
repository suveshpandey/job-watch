# JobWatch: Product Requirements Document (PRD)

**Status:** Draft v2 (owner decisions applied) · **Owner:** Suvesh · **Date:** 2026-12-29
**Audience:** a coding agent (or developer) who will set up and build this project from scratch.

---

## 1. Summary

A personal web app for a software engineer that **aggregates job postings from many tech companies into one searchable, filterable list**, along with a **directory of companies and their career pages**.

**Phase 1 (this PRD) is read-only.** It fetches jobs once a day, publishes them as static data, and shows them in a fast filterable UI. It has **no backend, no database, no login, and no application tracking.**

The project is structured as a **monorepo** so that accounts, application tracking (applied date, status, notes), a database and an API can be added later without rewrites.

### 1.1 Goals
1. One place to browse fresh software-engineering jobs across ~100+ companies.
2. A company directory with a career-page link for every company, so the app is **useful even when automatic fetching fails** for a company.
3. Reliable daily refresh (once a day, around 12:00 AM IST), with visible per-company health.
4. Architecture that makes adding a new company a **one-file config change**, and adding a new fetching method a **small, isolated adapter**.
5. Easy future extension (tracking, auth, DB, API) via a monorepo with clean package boundaries.

### 1.2 Non-goals (Phase 1)
- No user accounts or login.
- No saving "applied", status, notes, or any user-specific state. (Optional: see §9, client-only bookmarks are explicitly **out** of Phase 1.)
- No backend server, no database.
- No auto-apply. Applying is always manual on the company's own site.
- No scraping of LinkedIn, Indeed, Glassdoor or any site that forbids it (they are link-out only).
- No login-walled sources.

---

## 2. Users and use case

**Primary user:** one software engineer (the owner), applying to roles across big tech, mid-size tech, startups and consulting firms, with a focus on India but open to global/remote.

**Core use cases**
- "What new SWE jobs were posted since yesterday?"
- "Show backend roles in Bengaluru or remote at AI companies."
- "Take me to Company X's career page."
- "Which companies' fetchers are currently broken?"

---

## 3. Key findings that drive the design (feasibility test, 2026-12-28)

A probe script (`scripts/probe/fetch_test.py`, results in `scripts/probe/fetch_test_results.json`) tested ~110 sources. **67/110 (60%) returned jobs on the first naive pass.** Many misses were wrong board-name guesses and not real blocks, so the achievable rate is higher (target 75-80%).

| Source type | Result | Notes |
|---|---|---|
| **Greenhouse API** | Works, reliable | `https://boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true` |
| **Lever API** | Works, reliable | `https://api.lever.co/v0/postings/{company}?mode=json` |
| **Ashby API** | Works, reliable | `https://api.ashbyhq.com/posting-api/job-board/{board}` |
| **Workable API** | Works | `https://apply.workable.com/api/v1/widget/accounts/{account}` |
| **SmartRecruiters API** | Works | `https://api.smartrecruiters.com/v1/companies/{id}/postings` |
| **Workday (per-tenant JSON, POST)** | Works for NVIDIA, Salesforce, Adobe, Intel, Cisco, Workday; Walmart returned 422 (wrong site name) | `POST https://{host}/wday/cxs/{tenant}/{site}/jobs` |
| **Amazon** | Works (2,103 hits for "software engineer") | `https://www.amazon.jobs/en/search.json` (undocumented) |
| **Google** | Partially (HTML regex only) | Needs a proper parser; unverified |
| **Microsoft** | Connection error (not yet diagnosed) | Endpoint/host needs investigation |
| **Apple** | 404 on guessed endpoint | Needs correct internal endpoint or link-only |
| **Meta** | Page loads, no job data | Likely link-only |

**Suspect results (verify during build):** Ramp (1 job), Glean (1), ServiceNow (1), Zapier (2) returned implausibly few jobs, probably wrong or stale board. Do not trust until verified.

**Confirmed working ATS mappings (from the test):**
- Greenhouse: anthropic, stripe, figma, cloudflare, datadog, airbnb, coinbase, databricks, scaleai, block, twilio, mongodb, dropbox, pinterest, reddit, discord, instacart, robinhood, gitlab, elastic, okta, newrelic, pagerduty, vercel, grafanalabs, squarespace, brex, chime, spacex, waymo, airtable, gusto, faire, mercury, samsara, groww, inmobi
- Ashby: openai, notion, cohere, perplexity, snowflake, plaid, linear, anyscale, thoughtworks, atlan, zapier
- Lever: palantir, linkedin, cred, meesho
- Workable: huggingface
- SmartRecruiters: canva, freshworks, swiggy, glean, servicenow
- Workday: see §6.4

**Not found by naive guess (need investigation: wrong slug, Workday, or custom site):** Mistral, xAI, Atlassian, Shopify, Spotify, PayPal, Intuit, Snap, DoorDash, Rippling, Uber, Netflix, HashiCorp, HubSpot, Zendesk, Confluent, Postman, DigitalOcean, Etsy, Grammarly, Anduril, Rivian, Retool, Deel, EPAM, Globant, Slalom, Nagarro, Persistent, Razorpay, Zoho, Juspay, BrowserStack, Urban Company, PhonePe, Zerodha, Tesla, Slack, Zoom.

**Design conclusion:** the project is viable if we (a) use a **pluggable adapter architecture**, (b) treat every company as **"link-first, fetch-optional"**, and (c) make failure visible but harmless.

---

## 4. Core product principle: "link-first, fetch-optional"

Every company in the registry **must** have a `careerUrl`. Fetching jobs is an enhancement layered on top.

Resolution order per company, first that works wins:

1. **ATS adapter** (Greenhouse / Lever / Ashby / Workable / SmartRecruiters). Most reliable.
2. **Workday adapter**. Reliable once tenant/site are configured.
3. **Custom adapter** (Amazon, Microsoft, Google, etc.). Per-company, best-effort, may break.
4. **Headless-browser adapter** (Playwright, GitHub Actions only). For JS-heavy sites. Optional, Phase 1.5.
5. **Link-only**. No jobs listed; company card shows a prominent "Open careers page" button with optional pre-filled search URL (e.g. `?q=software+engineer`).

A company with `status: link-only` still appears in the company directory and in a "Link-only companies" section on the jobs page, so **no company is ever invisible**.

---

## 5. Architecture

### 5.1 Overview (no backend)

```
┌─────────────────────────────┐   daily 12:00 AM IST (18:30 UTC)
│ GitHub Actions (scheduled)  │
│  1. run fetchers (Node)     │
│  2. normalize + dedupe      │
│  3. write data snapshot     │
│  4. commit to repo / branch │
└──────────────┬──────────────┘
               │ push triggers
               ▼
┌─────────────────────────────┐
│ Vercel (static hosting)     │   Static site reads snapshot JSON
│  apps/web (Next.js, static) │   at build time. No server runtime.
└─────────────────────────────┘
```

- **"No backend" means no running server or DB.** Fetching happens in a scheduled CI job (GitHub Actions, free), not in Vercel functions. This avoids Vercel Hobby limits (function timeouts, no Playwright, approximate cron timing, shared datacenter IPs).
- The fetch job writes `data/jobs.json`, `data/companies.json`, `data/health.json` into the repo (or a dedicated `data` branch). The commit triggers a Vercel redeploy, which builds the static site from the snapshot.
- Filtering/search happens **client-side** over the snapshot (expected size: a few thousand jobs after role filtering, a few MB at most; see §7.4 for size controls).

### 5.2 Monorepo layout

Use **pnpm workspaces + Turborepo**, TypeScript everywhere.

```
jobwatch/
├─ apps/
│  └─ web/                    # Next.js (App Router), static export, Tailwind
├─ packages/
│  ├─ core/                   # Shared types + zod schemas (Job, Company, Health, Snapshot)
│  ├─ companies/              # Company registry (data only: one entry per company)
│  ├─ fetchers/               # Adapters + runner + normalization + dedupe
│  │   ├─ src/adapters/       # greenhouse.ts, lever.ts, ashby.ts, workable.ts,
│  │   │                      # smartrecruiters.ts, workday.ts, custom/amazon.ts, ...
│  │   ├─ src/runner.ts       # runs all adapters, isolates failures, writes snapshot
│  │   └─ src/normalize.ts    # role/seniority/location/remote normalization
│  └─ config/                 # shared tsconfig, eslint, prettier
├─ data/                      # generated snapshots (committed by CI)
│  ├─ jobs.json
│  ├─ companies.json
│  └─ health.json
├─ scripts/                   # dev scripts (e.g. probe tool to detect a company's ATS)
├─ .github/workflows/
│  ├─ fetch-jobs.yml          # daily cron + manual dispatch
│  └─ ci.yml                  # typecheck, lint, test on PRs
├─ turbo.json
├─ pnpm-workspace.yaml
└─ package.json
```

### 5.3 Why this layout enables the future

| Future feature | Where it plugs in, without rewriting |
|---|---|
| Application tracking (applied date, status, notes) | New `packages/tracking` (types + logic) + `apps/api` or DB layer; `core` already has stable `Job.id`. Web adds a `TrackingProvider`. |
| Database | Add `packages/db` (e.g. Drizzle + Postgres/Neon/Turso). Runner gains a "write to DB" sink next to "write JSON" sink (see `SnapshotSink` interface, §7.5). |
| Auth / login | Add `apps/api` (or Next.js route handlers) + auth lib. Web already isolates data access behind a `DataSource` interface (§8.6). |
| Real API | `apps/api` imports `core` and `fetchers`; web swaps the static `DataSource` for an HTTP one. |
| Notifications (email/Telegram on new jobs) | New `packages/notify` consumed by the runner after diffing snapshots. |
| More companies / fetch methods | Add a registry entry and/or an adapter file. Nothing else changes. |

**Rule:** UI code must never read snapshot files directly. It uses a `DataSource` interface so the storage can change later (§8.6). Fetcher code must never import UI code.

### 5.4 Tech choices (defaults; the agent may substitute equivalents with a note)

- Node 20+, TypeScript (strict), pnpm, Turborepo
- Web: Next.js (App Router) with `output: 'export'`, Tailwind CSS v4 with semantic color tokens (`bg-surface`, `text-muted`, `bg-primary`, ... defined in `globals.css`; light = ink + deep navy, dark = near-black + soft grey-white), **lucide-react** for all icons (no emoji or text glyphs as icons), TanStack Table or simple virtualized list, **Fuse.js** or **MiniSearch** for client-side fuzzy search
- Validation: **zod** (all external API responses are parsed through zod; unknown shapes fail that company, not the run)
- HTTP: native `fetch` with timeout (AbortController), retry with backoff, concurrency limiter (`p-limit`)
- Tests: Vitest; adapter tests use **recorded fixtures** (saved JSON responses), not live calls
- Playwright only in a separate optional CI job (Phase 1.5)

---

## 6. Data model

All types live in `packages/core` as zod schemas with inferred TS types.

### 6.1 Company (registry entry, `packages/companies`)

```ts
type Company = {
  id: string;                 // stable slug, e.g. "stripe"
  name: string;               // "Stripe"
  careerUrl: string;          // REQUIRED. Human career page, always present
  searchUrlTemplate?: string; // e.g. "https://.../jobs?q={query}&location={location}"
  website?: string;
  logoUrl?: string;
  category: CompanyCategory;  // see below
  tags?: string[];            // "ai", "fintech", "devtools", "india", ...
  hqCountry?: string;
  source: SourceConfig;       // how to fetch (or link-only)
};

type CompanyCategory =
  | "big-tech" | "ai-lab" | "large-product" | "mid-size"
  | "large-startup" | "small-startup" | "consulting" | "india-product";

type SourceConfig =
  | { type: "greenhouse"; board: string }
  | { type: "lever"; company: string }
  | { type: "ashby"; board: string }
  | { type: "workable"; account: string }
  | { type: "smartrecruiters"; company: string }
  | { type: "workday"; host: string; tenant: string; site: string; searchText?: string }
  | { type: "eightfold"; host: string; domain: string; api?: "apply" | "pcsx" }
  | { type: "custom"; adapter: string }       // name of a file in adapters/custom
  | { type: "browser"; adapter: string }      // Playwright adapter (Phase 1.5)
  | { type: "link-only"; reason?: string };   // e.g. "blocks bots"
```

Seed the registry from the previously generated PDF (`docs/software_engineer_career_pages.pdf`: 9 sections, 168 entries; 144 are companies in the registry and 23 are job boards in `resources`, minus one duplicate). Sections map to `category`. Job boards/aggregators in that PDF (LinkedIn Jobs, Indeed, Naukri, etc.) go in a separate `resources` list, not the company registry (see §8.5).

### 6.2 Job (normalized)

```ts
type Job = {
  id: string;            // `${companyId}:${sourceJobId}`, STABLE across runs
  companyId: string;
  title: string;
  url: string;           // canonical apply/job-detail URL (opens company site)
  location: {
    raw: string;                 // as given by the source
    cities: string[];            // normalized, e.g. ["Bengaluru"]
    countries: string[];         // ISO codes, e.g. ["IN"]
    remote: "remote" | "hybrid" | "onsite" | "unknown";
  };
  department?: string;
  employmentType?: "full-time" | "part-time" | "contract" | "internship" | "unknown";
  seniority?: "intern" | "entry" | "mid" | "senior" | "staff-plus" | "manager" | "unknown";
  roleFamily?: "software-engineer" | "ai-engineer" | "applied-ai" | "ml-engineer"
             | "fullstack" | "backend" | "frontend" | "mobile" | "platform-infra"
             | "data-engineer" | "devops-sre" | "security" | "qa" | "other";
  postedAt?: string;     // ISO, if source provides it
  updatedAt?: string;    // ISO, if source provides it
  firstSeenAt: string;   // ISO, set by our runner the first time we see the job
  lastSeenAt: string;    // ISO, updated every successful run that still sees it
  status: "open" | "closed";   // "closed" only after missing for N consecutive successful runs (N=2)
  descriptionSnippet?: string; // plain-text ~300 chars; ONLY kept when no full description is stored (keeps jobs.json small)
  hasDescription: boolean;     // true if a full description is stored in data/descriptions/{id}.json
  salary?: { min?: number; max?: number; currency?: string; period?: string };
};
```

**Critical:** `id` must be stable, as future application-tracking will key off it. `firstSeenAt` is how "New today / New this week" works for sources with no `postedAt`.

### 6.3 Health (per company, per run)

```ts
type CompanyHealth = {
  companyId: string;
  sourceType: SourceConfig["type"];
  lastAttemptAt: string;
  lastSuccessAt?: string;
  lastStatus: "ok" | "empty" | "error" | "blocked" | "skipped";
  jobCount: number;
  consecutiveFailures: number;
  errorMessage?: string;      // short, no secrets
  durationMs: number;
};
```

`empty` (0 jobs from a normally non-empty source) is treated as **suspect**, not success. Do not close existing jobs on an `empty` or `error` run.

### 6.4 Snapshot files (`data/`)

- `jobs.json`: `{ generatedAt, jobs: Job[] }`
- `companies.json`: `{ generatedAt, companies: Company[] }` (registry + latest health summary)
- `health.json`: `{ generatedAt, runDurationMs, companies: CompanyHealth[], summary: { ok, empty, error, blocked, linkOnly } }`
- `data/descriptions/{jobSlug}.json` (only when the source provides a description; `jobSlug` = `jobSlug(job.id)` from `@jobwatch/core`, a filesystem-safe id): `{ id, html (sanitized) }`. Loaded lazily by the job detail page and kept **out of** `jobs.json` to protect the size budget. Sanitize HTML on the fetcher side (allow-list tags: p, ul, ol, li, strong, em, a, br, h1-h4, code, pre); strip scripts, styles, iframes and inline handlers.
- Also write `data/jobs-by-company/{companyId}.json` **if** total size exceeds the budget in §7.4 (lets the UI lazy-load).

Keep a copy of the previous `jobs.json` in memory during a run to compute `firstSeenAt`, `lastSeenAt`, closed detection, and "new since last run".

---

## 7. Fetch pipeline (`packages/fetchers`)

### 7.1 Adapter interface

```ts
interface Adapter<C extends SourceConfig = SourceConfig> {
  type: C["type"];
  fetchJobs(company: Company, source: C, ctx: FetchContext): Promise<RawJob[]>;
}
// Each adapter maps its raw API response -> RawJob via a zod-validated mapper.
// normalize.ts then converts RawJob -> Job (location, role, seniority, remote).
```

Requirements per adapter:
- Validate the response with zod. A shape change fails **that company** with a clear error.
- Paginate fully (Workday, SmartRecruiters, Amazon paginate; cap at a sane max, e.g. 2,000 jobs per company, to protect the snapshot size).
- Request timeout (default 20s) and up to 2 retries with exponential backoff for 5xx/network errors. **Do not retry 403/429**: mark `blocked` and back off.
- Ship with **recorded-fixture unit tests**.

### 7.2 Runner behavior

1. Load registry. For each company, pick adapter from `source.type`.
2. Run with a **concurrency limit** (e.g. 4 overall, and max 1 concurrent request per host) plus **200-500 ms delay between requests to the same host**.
3. **Isolate failures:** one company throwing never aborts the run. Catch, record `CompanyHealth`, continue.
4. Normalize, filter (see §7.3), dedupe by `id`.
5. Merge with previous snapshot: set `firstSeenAt` (preserve if existing), `lastSeenAt`, mark `closed` only after the job is missing in **2 consecutive successful runs** of that company. On `error`/`blocked`/`empty`, **keep the previous jobs for that company untouched**.
6. Write snapshot files atomically (write temp, then rename). Never emit a partially written file.
7. Exit code 0 even if some companies failed. Exit non-zero only if the runner itself crashed or **more than 40% of non-link-only companies failed** (so CI flags a systemic problem while single failures stay quiet).

### 7.3 Role filtering (keep the snapshot focused)

**Target roles (owner decision):** Software Engineer, AI Engineer, Applied AI Engineer, Full-stack Engineer, Backend Engineer, Frontend Engineer, and closely related roles.

Include (title/department keyword match, case-insensitive), mapped to `roleFamily`:
- `software-engineer`: software engineer, SWE, SDE, software developer, member of technical staff (MTS), engineer I/II/III
- `ai-engineer` / `applied-ai`: AI engineer, applied AI, applied scientist (engineering-heavy), LLM engineer, GenAI engineer, forward-deployed engineer, AI solutions engineer
- `ml-engineer`: machine learning engineer, ML engineer, MLOps
- `backend`, `frontend`, `fullstack` (also "full stack", "full-stack"), `mobile` (iOS/Android)
- `platform-infra`, `devops-sre`, `data-engineer`, `security` (engineer), `qa` (SDET)
- Internships and early-career/new-grad roles are included with `seniority: intern/entry`.

Exclude: sales, recruiting, HR, finance, legal, marketing, design (unless "design engineer"), customer support, program/product management, research-scientist roles that are not engineering, and other non-engineering titles.

- The matcher is a configurable, unit-tested function in `packages/fetchers/src/normalize.ts` (positive keyword list, negative keyword list, and a precedence rule: negatives win unless an explicit engineering term is present, e.g. "Sales Engineer" is excluded but "Software Engineer, Sales Tools" is included). Config flag `FILTER_MODE=swe|all` (default `swe`).
- **Geography:** do not filter by location at fetch time (keep all). Location is filtered in the UI; see §8.2. **Primary focus is India and Remote.**

### 7.4 Size and performance budget

- Target snapshot: **≤ 5 MB raw / ≤ 1 MB gzipped** for `jobs.json`. If exceeded, split per company (§6.4) and lazy-load.
- `jobs.json` holds only `descriptionSnippet`. Full descriptions go to `data/descriptions/` (lazy-loaded). If that folder grows past ~50 MB, drop descriptions for `closed` jobs older than 30 days.
- Fetch run should finish in **< 10 minutes** on GitHub Actions.

### 7.5 Sinks (future-proofing)

Runner writes through a `SnapshotSink` interface:

```ts
interface SnapshotSink { write(snapshot: Snapshot): Promise<void>; read(): Promise<Snapshot | null>; }
```
Phase 1 implements `JsonFileSink` only. A `DbSink` can be added later without touching adapters.

### 7.6 Scheduling

- GitHub Actions workflow `fetch-jobs.yml`: `cron: "30 18 * * *"` (**12:00 AM IST = 18:30 UTC**), plus `workflow_dispatch` for manual runs.
- Steps: checkout → pnpm install (cached) → run fetchers → commit changed `data/*` with a bot commit (`chore(data): daily snapshot YYYY-MM-DD`) → push. Vercel's Git integration redeploys on push.
- GitHub cron can be delayed by several minutes; that's acceptable.
- Concurrency group to prevent overlapping runs.
- **Failure notification (optional):** if the run exits non-zero, the workflow fails and GitHub emails the repo owner by default.

### 7.7 Politeness and compliance

- Identify with an honest User-Agent (e.g. `jobwatch (personal, once-daily)`); **no proxies, IP rotation or fingerprint evasion.**
- Respect `robots.txt` for any HTML/custom source. Skip disallowed paths and mark the company `link-only`.
- On 403/429: mark `blocked`, do not retry that run, and keep prior data.
- **Do not fetch LinkedIn, Indeed, Glassdoor, Naukri, etc.** They are link-out resources only.
- Only public, unauthenticated endpoints. No credentials stored in the repo.
- Cache with ETag/Last-Modified where supported to reduce load.

---

## 8. Web app (`apps/web`)

Static Next.js site, mobile-responsive, light and dark mode, fast. All data loads from snapshot JSON via a `DataSource`.

### 8.1 Pages

| Route | Purpose |
|---|---|
| `/` or `/jobs` | **Main jobs list**: search, filters, sort, "New" badges. |
| `/job?id=<jobId>` | **Job description page (in scope for Phase 1).** Title, company, location/remote, seniority, posted/first-seen, the **sanitized full description** (lazy-loaded from `data/descriptions/{id}.json`), a prominent **Apply button (opens `url` in a new tab)**, and a link to the company page. If `hasDescription=false`, show the snippet (if any), the Apply button, and a note that the full description is not available and can be viewed on the company site. The list row keeps its own Apply button too. Rendered client-side from the snapshot (one static page, `?id=` query) to avoid thousands of pre-rendered pages. |
| `/recent` | **Recently posted.** Fresh jobs (last 24 hours by default; 3-day and 7-day switch), newest first, grouped by day (Today / Yesterday / date). Same India + Remote default and role/search filters, state in the URL (`?w=3d`). Uses the company's `postedAt`, falling back to `firstSeenAt` for jobs first seen after the initial seeding run. The nav shows a count badge of jobs from the last 24 hours. |
| `/companies` | **Company directory**: grid/list of all companies with filters (category, tag, source status). Every card has "Careers page" link and job count. |
| `/companies/[id]` | Company page: info, health badge, its open jobs, careers link, search-URL shortcut. |
| `/status` | **Health dashboard**: per-company last success, status, failures; summary counts; generatedAt. |
| `/resources` | Job boards and aggregators (LinkedIn, Indeed, Naukri, Wellfound, YC Work at a Startup, HN Who's Hiring, Levels.fyi, etc.) as link-outs, from the PDF sections 6 and 9. |

### 8.2 Jobs list: functional requirements

- **Search:** instant client-side fuzzy search over title, company, location, department.
- **Filters** (multi-select, combinable, reflected in the URL query string so views are shareable/bookmarkable):
  - Company (searchable multi-select) and Company category
  - Role family (software engineer, AI engineer, applied AI, ML engineer, full-stack, backend, frontend, mobile, platform/infra, data engineer, devops/SRE, etc.)
  - Seniority (intern / entry / mid / senior / staff+ / manager)
  - **Location (required, owner priority):** quick-filter chips for **India** and **Remote** at the top of the filter bar, plus country, city (e.g. Bengaluru, Hyderabad, Pune, Mumbai, Delhi NCR, Chennai) and **Remote / Hybrid / Onsite**. **Default view on first load: India + Remote selected** (one click clears to "All locations"). The Remote chip includes globally remote roles and roles remote within a region that includes India. Region-restricted remote roles (e.g. "Remote, US only") get a badge and are excluded from the Remote chip by default.
  - Employment type
  - **Posted/first seen:** Today, Last 3 days, Last 7 days, Last 30 days
  - Source type (optional, advanced)
- **Sort:** Newest first (default; by `postedAt` fallback `firstSeenAt`), Company A-Z, Title A-Z.
- **"New" badge:** job with `firstSeenAt` within the last 24 hours (or since last run).
- **Row content:** company logo/name, title, location + remote badge, seniority, posted/first-seen relative time, **Apply** button (external link, `rel="noopener noreferrer"`, opens new tab).
- **Counts:** "Showing N of M jobs", per-filter facet counts where cheap.
- **Pagination or virtualization** for large lists (target smooth scrolling at 5k+ rows).
- **Empty/zero states:** clear message and "clear filters" action.
- **Link-only companies panel:** collapsible section listing companies with no fetched jobs and their careers links, so nothing is missing from view.
- **Header shows:** "Last updated {relative time}" from `generatedAt`, and a warning banner if the snapshot is older than 48 hours.

### 8.3 Company directory: functional requirements

- Search by name; filter by category, tags (ai, fintech, india...), and **fetch status** (live / link-only / failing).
- Card: logo, name, category, job count (or "Link only"), health dot (green/amber/red), **"Careers page" button** (always present), optional "Search jobs there" using `searchUrlTemplate`.

### 8.4 Status page

- Table: company, source type, last success, last status, consecutive failures, error message.
- Summary tiles: total companies, live, link-only, failing.
- Sort/filter by status so broken sources are easy to find. This is the main maintenance tool.

### 8.5 Resources page

Static list from `packages/companies/src/resources.ts`: name, URL, description, category (aggregator / startup boards / regional).

### 8.6 Data access abstraction (important for the future)

```ts
interface DataSource {
  getJobs(): Promise<Job[]>;
  getCompanies(): Promise<Company[]>;
  getHealth(): Promise<HealthReport>;
}
// Phase 1: StaticJsonDataSource (fetch from /data/*.json at build/runtime)
// Future:  ApiDataSource (HTTP), same interface
```
UI components receive data via this interface/hook only. A future `TrackingStore` (applied/status/notes) will be a **separate interface** and not part of Phase 1. Reserve a UI slot (e.g. an actions column in the job row) so adding an "Applied" action later is non-disruptive.

### 8.7 UX and quality bar

- Accessible (keyboard navigation, focus states, semantic HTML, contrast AA).
- Responsive down to mobile width; filters collapse into a drawer on mobile.
- Lighthouse performance ≥ 90 on the jobs page with a full snapshot.
- No tracking/analytics in Phase 1.

---

## 9. Explicitly out of scope for Phase 1 (but designed for)

| Deferred feature | Preparation already in the design |
|---|---|
| Applied / status / notes tracking | Stable `Job.id`; `DataSource` + reserved row-actions slot; `packages/` boundary for a future `tracking` package. |
| Login / accounts | Web talks to data only via interfaces; add `apps/api` later. |
| Database | `SnapshotSink` interface; add `packages/db`. |
| Alerts for new jobs | `firstSeenAt` + run diff; add `packages/notify`. |
| Client-only bookmarks (localStorage) | Not built in Phase 1; trivial later via the tracking interface. |

---

## 10. Company registry: seeding and maintenance

- **Seed** from the PDF (168 entries). Prioritize by working source first.
- **Detection helper (`scripts/detect-ats`):** given a company name or careers URL, probe common ATS patterns (Greenhouse/Lever/Ashby/Workable/SmartRecruiters/Workday) with slug guesses and print a ready-to-paste `source` config. This is how misses get fixed quickly. (Re-use logic from `jobwatch/scripts/fetch_test.py`.)
- **Registry validation test:** CI fails if any company lacks `careerUrl`, has duplicate `id`, or has an invalid `source`.
- **Adding a company** = add one entry in `packages/companies/src/registry/*.ts`. No other file changes.
- A **"second pass" milestone** (M2) resolves the ~40 unmatched companies in §3 and the 4 suspect results. Anything still unresolved is set to `link-only` with a `reason`, but it **stays in the directory with its careers link.**

---

## 11. Milestones

| # | Milestone | Deliverable | Done when |
|---|---|---|---|
| **M0** | Monorepo scaffold | pnpm + Turborepo, packages/apps skeletons, lint/test/typecheck CI | `pnpm build`, `pnpm test` pass; web renders a placeholder |
| **M1** | Core + registry | zod schemas; registry seeded with all 168 PDF entries (all with `careerUrl`); validation test | Registry test green |
| **M2** | ATS adapters | Greenhouse, Lever, Ashby, Workable, SmartRecruiters + runner + normalization + dedupe + fixtures/tests | Snapshot generated locally for all confirmed ATS companies |
| **M3** | Workday + custom adapters | Workday adapter; Amazon; investigate Microsoft, Google, Apple; others best-effort; unresolved → link-only | Health report shows ≥75% of non-link-only companies OK |
| **M4** | Web: jobs + companies | Jobs list with search/filters (India + Remote default)/sort/New badge; job description page; company directory and detail; link-only panel | Usable end-to-end on a real snapshot |
| **M5** | Status + resources + polish | Status page, resources page, dark mode, responsive, a11y, perf pass | Lighthouse ≥ 90, a11y checks pass |
| **M6** | Automation + deploy | GitHub Actions daily cron; Vercel deploy from repo; stale-data banner | Two consecutive unattended daily runs succeed |
| **M7 (optional)** | Playwright adapters | Optional CI job for JS-heavy sites | Improves coverage for specific named companies |

---

## 12. Acceptance criteria (Phase 1)

1. Every company in the registry has a working `careerUrl` link in the UI.
2. ≥ **75%** of companies with a non-link-only source return jobs in a normal run; the rest degrade to link-only or show a failing health badge. **No company disappears.**
3. A single company failing never prevents others from updating and never deletes previously fetched jobs.
4. Daily GitHub Actions run updates the snapshot unattended and Vercel redeploys; "Last updated" is accurate.
5. Jobs list supports search, all filters in §8.2, sort, and shareable URLs; handles 5k+ jobs smoothly.
6. Apply button always opens the company's own job URL in a new tab. No auto-apply.
7. Adding a new ATS company requires editing **only** the registry (one entry).
8. Adding a new custom adapter requires adding **one adapter file + a registry entry**.
9. No server, DB, login, or user-data storage exists in Phase 1.
10. CI runs typecheck, lint and unit tests (with recorded fixtures) on every PR.
11. README documents setup, how to add a company, how to add an adapter, how to run the fetcher locally, and how the daily job works.

---

## 13. Risks and open questions

**Risks**
| Risk | Mitigation |
|---|---|
| Custom big-tech endpoints (Google, Apple, Meta, Microsoft) break or block datacenter IPs | Link-first design; per-company isolation; health page; keep prior data; accept link-only |
| ATS board name changes or company switches ATS | Health flags failures; detect-ats script; one-line registry fix |
| Misleading data from wrong/stale boards (e.g. 1-job results) | Treat suspiciously low counts as `empty`/suspect; manual verification in M3 |
| Snapshot grows too large | Role filtering, snippets only, per-company split fallback |
| ToS/legal concerns on scraping | Use official/public APIs first; honor robots.txt; low volume (once/day); no evasion; no LinkedIn/Indeed scraping |
| GitHub Actions cron delays or disabled after repo inactivity | Daily commits keep it active; manual dispatch available; stale-data banner |

**Open questions (items 1, 2 and 5 are resolved; 3 and 4 use the defaults shown)**
1. ~~Geography~~ **Decided:** keep the location filter; India and Remote are the primary quick filters and the default view (§8.2). All locations are still fetched.
2. ~~Roles~~ **Decided:** software engineer, AI engineer, applied AI, full-stack, backend, frontend, and closely related roles (§7.3).
3. **Repo name and host:** default `jobwatch`; Vercel + GitHub assumed.
4. **Data storage in git:** default commit snapshots to `main` under `data/`; alternative is a separate `data` branch if commit noise is a concern.
5. ~~Job detail pages~~ **Decided:** in scope, with the full description when available (§8.1).

---

## 14. Handoff notes for the building agent

- Start at **M0** and proceed in order; each milestone should leave the repo building and tested.
- **Do not hit live company APIs in unit tests.** Record fixtures once (a small script that saves responses), commit them, and test mappers against them.
- Reuse the existing probe at `scripts/probe/fetch_test.py` as reference for endpoints and the confirmed board names in §3. Reimplement in TypeScript; don't depend on Python.
- Treat the **confirmed working** list in §3 as the initial seed for sources; resolve the not-found list in M3.
- Keep fetch volume polite (§7.7). Never add proxy rotation or bot-detection evasion.
- Keep Phase 1 free of backend/DB/auth code, but **honor the extension points** in §5.3, §7.5 and §8.6. Don't build them out; just don't paint into a corner.
- Write a short `README.md` at the repo root and a `CONTRIBUTING.md` section on adding companies and adapters.
- Don't commit secrets. Phase 1 needs none.


---

## 15. Implementation status (as built)

All milestones M0 to M6 are implemented. Notes where the build refines the plan above:

- **Registry:** 144 companies (every one has a `careerUrl`). About half have a working source; the rest are `link-only` with the reason recorded. Check `/status` for live numbers.
- **Adapters built:** greenhouse, lever, ashby, workable, smartrecruiters, workday, eightfold (Netflix), custom/amazon. Microsoft, Apple, Meta, Google, Atlassian, Uber, Spotify, PayPal and others were probed (`scripts/probe/second_pass.py`) and did not yield a usable public endpoint, so they are link-only. To enable one, add an adapter under `packages/fetchers/src/adapters/custom/` and change its registry entry.
- **Workday and SmartRecruiters** return listings only (no per-job description request), so those jobs have `hasDescription: false` and the detail page links out.
- **Role filter:** applied at fetch time (`FILTER_MODE=swe`, rules in `normalize/role.ts`, unit-tested). Hardware, sales, pre-sales, management and other non-engineering titles are excluded.
- **Politeness:** per-host throttle (300 ms default, 1.5 s for Eightfold), 90 s timeout (some boards are huge), one polite backoff on HTTP 429, no retry on 403, honest User-Agent.
- **Web data flow:** `apps/web/scripts/sync-data.mjs` copies `data/` to `public/data` before dev/build. Pages read it through `StaticJsonDataSource`.
- **Helpers:** `pnpm fetch:jobs [--only=a,b] [--mode=swe|all] [--dry]`, and `pnpm --filter @jobwatch/fetchers detect-ats "<company>"` to find a company's ATS.
- **Known gaps / next steps:** Playwright adapters (M7), more custom adapters for big tech, per-company `searchUrlTemplate` links, and a Lighthouse pass on a deployed build.


---

## 16. AI enrichment (as built)

**What:** during the daily fetch, a small model (Claude Haiku 5.5, override with `ENRICH_MODEL`) reads each **priority job's** description once and stores structured facts in `job.ai`:

- `skills` (max 12, canonical names such as "Kubernetes", "PostgreSQL"), `minYears` / `maxYears`, `seniority`, `remoteIncludesIndia`, and a one-sentence `summary`.

**Scope (cost control):** only open jobs that are in India or remote-and-not-region-limited (the app's default view), that have a stored description, and that have no `ai` yet. That is roughly 200-300 jobs on the first run and a handful per day afterwards. Hard cap per run: `--ai-limit` (default 400). A failed job is skipped, never fails the run.

**How it is used:**
- It fills gaps the regex rules leave: unknown seniority, and whether a "remote" role includes India (adjusts `remoteRestricted`).
- New filters: **Tech stack** (a job must have all selected skills) and **Experience** (0-2 / 3-5 / 6+ years); skill badges on job rows; an "At a glance" card on the job page, labelled AI-extracted.

**Pipeline:** `packages/fetchers/src/enrich/` (`extractor.ts` calls the Anthropic Messages API with a JSON-schema structured output; `index.ts` selects targets, runs them with limited concurrency, and applies results). `ai` is carried across runs in `mergeCompanyJobs`, so each job is paid for once. The Extractor is an interface, so tests use a fake and never call the API.

**Running it:** set `ANTHROPIC_API_KEY` (locally in the shell, in CI as the repository secret `ANTHROPIC_API_KEY`). Without a key the step is skipped and everything else works. `--no-ai` forces it off. The run summary prints token usage and an estimated cost.

**Not done / ideas:** resume-based match scoring in the browser using `ai.skills`, a daily digest of the best new matches, and a natural-language search box (needs a backend).
