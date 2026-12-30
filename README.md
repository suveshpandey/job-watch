# JobWatch

A daily-updated job board that pulls software engineering openings straight from 140+ company career pages, filtered for India and remote. Phase 1 is read-only: no backend, no database, no login.

- **Product spec:** [docs/PRD.md](docs/PRD.md) (read this first)
- **Company list source:** [docs/software_engineer_career_pages.pdf](docs/software_engineer_career_pages.pdf)

## Layout

```
apps/web            Next.js static site (UI)
packages/core       Shared zod schemas + types + DataSource/SnapshotSink interfaces
packages/companies  Company registry (data only) + resources list
packages/fetchers   Adapters (greenhouse, ...) + runner (daily fetch)
packages/config     Shared tsconfig
data/               Generated snapshots (committed by CI)
scripts/probe       Original Python feasibility probe (reference for endpoints)
docs/               PRD and source documents
```

## Commands

```bash
pnpm install
pnpm dev         # run the web app
pnpm typecheck
pnpm test
pnpm build
pnpm fetch:jobs  # run the fetchers locally (not "pnpm fetch", that is a built-in pnpm command)
```

## How it works

1. `pnpm fetch:jobs` reads the company registry, calls each company's public job source (Greenhouse, Lever, Ashby, Workable,
   SmartRecruiters, Workday, Eightfold, Amazon), keeps software-engineering roles, and writes `data/jobs.json`,
   `data/companies.json`, `data/health.json` and `data/descriptions/*.json`.
2. `apps/web` copies `data/` into `public/data` and renders a static site (`pnpm dev` / `pnpm build`).
3. GitHub Actions runs the fetch daily at 12:00 AM IST (18:30 UTC) and commits the snapshot; Vercel redeploys on push.

Companies with no usable public source stay in the directory as **link-only** with their careers-page link.
A failing source never deletes its previous jobs; check `/status` in the app.

## AI enrichment (optional)

With `ANTHROPIC_API_KEY` set, the fetch also asks a small Claude model to extract tech stack, years of experience, seniority and a
one-line summary for India and remote jobs (a few hundred jobs the first time, a handful per day after). That powers the
**Tech stack** and **Experience** filters. Without the key everything else still works.

```bash
ANTHROPIC_API_KEY=sk-ant-... pnpm fetch:jobs        # local
# CI: add a repository secret named ANTHROPIC_API_KEY (Settings > Secrets and variables > Actions)
```

## Common tasks

- **Add a company:** add one entry under `packages/companies/src/registry/`. Find its ATS with
  `pnpm --filter @jobwatch/fetchers detect-ats "Company Name"`.
- **Add a custom adapter:** add a file in `packages/fetchers/src/adapters/custom/`, register it in `adapters/index.ts`,
  and point the company's `source` at `{ type: "custom", adapter: "<name>" }`.
- **Fetch one company:** `pnpm fetch:jobs --only=stripe,figma` (add `--dry` to skip writing).
- **Change which roles are kept:** `packages/fetchers/src/normalize/role.ts` (unit-tested).

## Status

Phase 1 is built (PRD milestones M0-M6): fetchers, normalization, snapshot, and the full UI (jobs with filters and
India + Remote default, a Recent page for fresh postings grouped by day, job description pages, companies, status, resources). Not done yet: Playwright adapters (M7) and
custom adapters for Google, Microsoft, Apple and Meta (currently link-only). See PRD section 15.
