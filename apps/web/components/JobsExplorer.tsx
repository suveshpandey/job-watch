"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import MiniSearch from "minisearch";
import type { Company, Job } from "@jobwatch/core";
import { useData } from "@/lib/data-context";
import {
  CATEGORY_LABELS, COUNTRY_LABELS, EMPLOYMENT_LABELS, EXP_LABELS, MODE_LABELS, POSTED_LABELS, ROLE_LABELS, SENIORITY_LABELS,
  applyFilters, isNewJob, jobDate, parseFilters, serializeFilters, sortJobs, type Filters, type Posted, type Sort,
} from "@/lib/filters";
import { Chip, EmptyState, Loading, MultiSelect, type Option } from "./ui";
import { JobRow } from "./JobRow";
import Link from "next/link";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";

const PAGE = 40;

function facet(jobs: Job[], get: (j: Job) => string[], labels?: Record<string, string>, order?: string[]): Option[] {
  const m = new Map<string, number>();
  for (const j of jobs) for (const v of new Set(get(j))) m.set(v, (m.get(v) ?? 0) + 1);
  const opts = [...m].map(([value, count]) => ({ value, label: labels?.[value] ?? value, count }));
  return order ? opts.sort((a, b) => order.indexOf(a.value) - order.indexOf(b.value)) : opts.sort((a, b) => b.count! - a.count!);
}

/** Jobs list with search + filters. State lives in the URL query string so views are shareable. `fixedCompany` locks it to one company. */
export function JobsExplorer({ fixedCompany }: { fixedCompany?: string }) {
  const data = useData();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [shown, setShown] = useState(PAGE);
  const [drawer, setDrawer] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);

  const f = useMemo(() => parseFilters(new URLSearchParams(params.toString())), [params]);
  const update = useCallback((patch: Partial<Filters>) => {
    const next = { ...f, ...patch };
    const qs = serializeFilters(next);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    setShown(PAGE);
  }, [f, router, pathname]);

  const ready = data.status === "ready" ? data : null;
  const openJobs = useMemo(() => (ready ? ready.jobs.filter((j) => j.status === "open" && (!fixedCompany || j.companyId === fixedCompany)) : []), [ready, fixedCompany]);

  const search = useMemo(() => {
    if (!ready) return null;
    const ms = new MiniSearch<Job & { companyName: string }>({
      fields: ["title", "companyName", "locRaw", "department"],
      idField: "id",
      extractField: (doc, field) => (field === "locRaw" ? doc.location.raw : field === "companyName" ? doc.companyName : (doc as never)[field]),
      searchOptions: { boost: { title: 3, companyName: 2 }, prefix: true, fuzzy: 0.2, combineWith: "AND" },
    });
    ms.addAll(openJobs.map((j) => ({ ...j, companyName: ready.companyById.get(j.companyId)?.name ?? j.companyId })));
    return ms;
  }, [ready, openJobs]);

  const result = useMemo(() => {
    if (!ready || !search) return null;
    const categoryOf = (id: string) => ready.companyById.get(id)?.category;
    const nameOf = (id: string) => ready.companyById.get(id)?.name ?? id;
    const effective: Filters = fixedCompany ? { ...f, companies: [] } : f;
    let pool = openJobs;
    let rank: Map<string, number> | undefined;
    if (f.q.trim()) {
      const hits = search.search(f.q.trim());
      rank = new Map(hits.map((h) => [h.id as string, h.score]));
      pool = pool.filter((j) => rank!.has(j.id));
    }
    const filtered = applyFilters(pool, effective, { baseline: ready.baseline, now: now || Date.now(), categoryOf });
    const sorted = sortJobs(filtered, f.sort === "relevance" && !rank ? "newest" : f.sort, { baseline: ready.baseline, nameOf, rank });
    // facets are computed on the location-filtered pool so counts stay meaningful
    return { sorted, pool };
  }, [ready, search, openJobs, f, now, fixedCompany]);

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <EmptyState title="Could not load jobs">{data.message}</EmptyState>;
  if (!ready || !result) return null;

  const { sorted, pool } = result;
  const generatedAt = Date.parse(ready.health.generatedAt);
  const toggleLoc = (c: "in" | "remote") => update({ loc: f.loc.includes(c) ? f.loc.filter((x) => x !== c) : [...f.loc, c] });
  const companyOpts: Option[] = facet(pool, (j) => [j.companyId]).map((o) => ({ ...o, label: ready.companyById.get(o.value)?.name ?? o.value })).sort((a, b) => a.label.localeCompare(b.label));
  const cityOpts = facet(pool, (j) => j.location.cities).slice(0, 80);
  const skillOpts = facet(pool, (j) => j.ai?.skills ?? []).slice(0, 80);
  const expOpts = facet(pool, (j) => { const b = j.ai?.minYears; return b === null || b === undefined ? [] : [b <= 2 ? "0-2" : b <= 5 ? "3-5" : "6+"]; }, EXP_LABELS, Object.keys(EXP_LABELS));
  const countryOpts = facet(pool, (j) => j.location.countries, COUNTRY_LABELS);
  const activeCount = f.companies.length + f.categories.length + f.roles.length + f.seniority.length + f.countries.length + f.cities.length + f.workMode.length + f.employment.length + f.skills.length + f.exp.length + (f.posted !== "all" ? 1 : 0);

  const filters = (
    <div className="space-y-3">
      {!fixedCompany && <MultiSelect label="Company" options={companyOpts} selected={f.companies} onChange={(v) => update({ companies: v })} />}
      {!fixedCompany && <MultiSelect label="Company type" options={facet(pool, (j) => [ready.companyById.get(j.companyId)?.category ?? ""], CATEGORY_LABELS).filter((o) => o.value)} selected={f.categories} onChange={(v) => update({ categories: v })} />}
      <MultiSelect label="Role" options={facet(pool, (j) => [j.roleFamily ?? "other"], ROLE_LABELS)} selected={f.roles} onChange={(v) => update({ roles: v })} />
      <MultiSelect label="Seniority" options={facet(pool, (j) => [j.seniority ?? "unknown"], SENIORITY_LABELS, Object.keys(SENIORITY_LABELS))} selected={f.seniority} onChange={(v) => update({ seniority: v })} />
      <MultiSelect label="Work mode" options={facet(pool, (j) => [j.location.remote], MODE_LABELS)} selected={f.workMode} onChange={(v) => update({ workMode: v })} />
      {skillOpts.length > 0 && <MultiSelect label="Tech stack (AI)" options={skillOpts} selected={f.skills} onChange={(v) => update({ skills: v })} />}
      {expOpts.length > 0 && <MultiSelect label="Experience (AI)" options={expOpts} selected={f.exp} onChange={(v) => update({ exp: v })} />}
      <MultiSelect label="Country" options={countryOpts} selected={f.countries} onChange={(v) => update({ countries: v })} />
      <MultiSelect label="City" options={cityOpts} selected={f.cities} onChange={(v) => update({ cities: v })} />
      <MultiSelect label="Employment" options={facet(pool, (j) => [j.employmentType ?? "unknown"], EMPLOYMENT_LABELS)} selected={f.employment} onChange={(v) => update({ employment: v })} />
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Posted</span>
        <select value={f.posted} onChange={(e) => update({ posted: e.target.value as Posted })} className="field w-full">
          {Object.entries(POSTED_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {activeCount > 0 && <button type="button" className="btn-ghost -ml-3 !py-1" onClick={() => update({ companies: [], categories: [], roles: [], seniority: [], countries: [], cities: [], workMode: [], employment: [], skills: [], exp: [], posted: "all" })}>Clear filters ({activeCount})</button>}
    </div>
  );

  const linkOnly = ready.companies.filter((c) => c.source.type === "link-only" || !ready.health.companies.some((h) => h.companyId === c.id && h.lastStatus === "ok"));

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="hidden lg:block"><div className="sticky top-20">{filters}</div></aside>

      <section>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input type="search" value={f.q} onChange={(e) => update({ q: e.target.value, sort: e.target.value ? "relevance" : "newest" })}
            placeholder="Search title, company, location…" aria-label="Search jobs"
            className="field w-full py-2.5 pl-10" /></div>
          <select value={f.sort} onChange={(e) => update({ sort: e.target.value as Sort })} aria-label="Sort" className="field py-2.5">
            {f.q && <option value="relevance">Relevance</option>}
            <option value="newest">Newest</option><option value="company">Company A–Z</option><option value="title">Title A–Z</option>
          </select>
          <button type="button" className="btn-outline py-2.5 lg:hidden" onClick={() => setDrawer(true)}><SlidersHorizontal size={16} aria-hidden /> Filters{activeCount ? ` (${activeCount})` : ""}</button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Location">
          <span className="mr-1 text-sm text-muted">Location</span>
          <Chip active={f.loc.includes("in")} onClick={() => toggleLoc("in")}>India</Chip>
          <Chip active={f.loc.includes("remote")} onClick={() => toggleLoc("remote")}>Remote</Chip>
          <Chip active={f.loc.length === 0} onClick={() => update({ loc: [] })}>All locations</Chip>
        </div>

        <p className="mt-4 text-sm text-muted" aria-live="polite">
          Showing <strong>{Math.min(shown, sorted.length)}</strong> of <strong>{sorted.length}</strong> jobs
          {sorted.length !== openJobs.length && <> (from {openJobs.length} total)</>}
        </p>

        {sorted.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No jobs match these filters">
              {openJobs.length === 0 ? <>No data yet. Run <code>pnpm fetch:jobs</code> to fetch jobs.</> :
                <button className="btn-outline mt-1" onClick={() => update({ q: "", loc: [], companies: [], categories: [], roles: [], seniority: [], countries: [], cities: [], workMode: [], employment: [], skills: [], exp: [], posted: "all" })}>Clear all filters</button>}
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {sorted.slice(0, shown).map((j) => (
              <JobRow key={j.id} job={j} company={ready.companyById.get(j.companyId)} now={now || generatedAt}
                isNew={isNewJob(j, ready.baseline, generatedAt)} date={jobDate(j, ready.baseline)} />
            ))}
          </ul>
        )}
        {shown < sorted.length && (
          <div className="mt-4 text-center">
            <button className="btn-outline px-6" onClick={() => setShown(shown + PAGE)}>Show more</button>
          </div>
        )}

        {!fixedCompany && (
          <details className="card mt-10 p-4">
            <summary className="cursor-pointer text-sm font-medium">Companies without automatic listings ({linkOnly.length}): open their careers pages directly</summary>
            <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {linkOnly.map((c) => <li key={c.id}><a className="inline-flex items-center gap-1 text-fg/80 hover:text-fg hover:underline hover:underline-offset-4" href={c.careerUrl} target="_blank" rel="noopener noreferrer">{c.name} <ArrowUpRight size={13} aria-hidden /></a></li>)}
            </ul>
            <p className="mt-3 text-xs text-muted">See the <Link className="underline" href="/status">status page</Link> for fetch health.</p>
          </details>
        )}
      </section>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 w-80 max-w-full overflow-y-auto bg-surface p-4">
            <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Filters</h2><button className="btn-ghost h-8 w-8 !p-0" onClick={() => setDrawer(false)} aria-label="Close filters"><X size={18} aria-hidden /></button></div>
            {filters}
            <button className="btn-primary mt-6 w-full" onClick={() => setDrawer(false)}>Show {sorted.length} jobs</button>
          </div>
        </div>
      )}
    </div>
  );
}
