"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, Sparkles } from "lucide-react";
import { useData } from "@/lib/data-context";
import {
  RECENT_WINDOWS, ROLE_LABELS, applyFilters, groupByDay, parseFilters, recentJobs, serializeFilters, type Filters, type RecentWindow,
} from "@/lib/filters";
import { Chip, EmptyState, Loading, MultiSelect } from "./ui";
import { JobRow } from "./JobRow";

function Inner() {
  const data = useData();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);

  const f = useMemo(() => parseFilters(new URLSearchParams(params.toString())), [params]);
  const win = (params.get("w") as RecentWindow) in RECENT_WINDOWS ? (params.get("w") as RecentWindow) : "24h";

  const update = useCallback((patch: Partial<Filters>, w: RecentWindow = win) => {
    const qs = new URLSearchParams(serializeFilters({ ...f, ...patch }));
    if (w !== "24h") qs.set("w", w);
    const s = qs.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }, [f, win, router, pathname]);

  const ready = data.status === "ready" ? data : null;

  const fresh = useMemo(() => {
    if (!ready || !now) return [];
    const base = recentJobs(ready.jobs, RECENT_WINDOWS[win].ms, ready.baseline, now);
    const allowed = new Set(
      applyFilters(base.map((b) => b.job), { ...f, q: "", sort: "newest", posted: "all" }, { baseline: ready.baseline, now, categoryOf: (id) => ready.companyById.get(id)?.category }).map((j) => j.id),
    );
    const q = f.q.trim().toLowerCase();
    return base.filter(({ job }) => allowed.has(job.id) && (!q || `${job.title} ${ready.companyById.get(job.companyId)?.name ?? ""} ${job.location.raw}`.toLowerCase().includes(q)));
  }, [ready, now, win, f]);

  if (data.status === "loading" || !now) return <Loading />;
  if (data.status === "error") return <EmptyState title="Could not load jobs">{data.message}</EmptyState>;
  if (!ready) return null;

  const groups = groupByDay(fresh, now);
  const roleOpts = Object.entries(
    fresh.reduce<Record<string, number>>((m, { job }) => ((m[job.roleFamily ?? "other"] = (m[job.roleFamily ?? "other"] ?? 0) + 1), m), {}),
  ).map(([value, count]) => ({ value, label: ROLE_LABELS[value] ?? value, count }));
  const toggleLoc = (c: "in" | "remote") => update({ loc: f.loc.includes(c) ? f.loc.filter((x) => x !== c) : [...f.loc, c] });
  const generatedAt = Date.parse(ready.health.generatedAt);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-64">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" value={f.q} onChange={(e) => update({ q: e.target.value })} placeholder="Search recent jobs…" aria-label="Search recent jobs" className="field w-full py-2.5 pl-10" />
        </div>
        <div className="w-44"><MultiSelect label="Role" options={roleOpts} selected={f.roles} onChange={(v) => update({ roles: v })} /></div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Location">
          <span className="mr-1 text-sm text-muted">Location</span>
          <Chip active={f.loc.includes("in")} onClick={() => toggleLoc("in")}>India</Chip>
          <Chip active={f.loc.includes("remote")} onClick={() => toggleLoc("remote")}>Remote</Chip>
          <Chip active={f.loc.length === 0} onClick={() => update({ loc: [] })}>All locations</Chip>
        </div>
        <div className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Time window">
          {(Object.keys(RECENT_WINDOWS) as RecentWindow[]).map((w) => (
            <button key={w} type="button" aria-pressed={win === w} onClick={() => update({}, w)}
              className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${win === w ? "bg-primary text-primary-fg" : "text-muted hover:text-fg"}`}>
              {RECENT_WINDOWS[w].label.replace("Last ", "")}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-muted" aria-live="polite">
        <strong className="text-fg">{fresh.length}</strong> new {fresh.length === 1 ? "job" : "jobs"} in the {RECENT_WINDOWS[win].label.toLowerCase()}
        {" "}· data refreshed {new Date(generatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
      </p>

      {fresh.length === 0 ? (
        <div className="mt-4">
          <EmptyState title={`Nothing new in the ${RECENT_WINDOWS[win].label.toLowerCase()}`}>
            {win !== "7d" ? <button className="btn-outline mt-1" onClick={() => update({}, win === "24h" ? "3d" : "7d")}>Look further back</button>
              : f.loc.length > 0 ? <button className="btn-outline mt-1" onClick={() => update({ loc: [] })}>Show all locations</button> : "Check back after the next daily refresh."}
          </EmptyState>
        </div>
      ) : (
        <div className="mt-2 space-y-8">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="sticky top-14 z-10 -mx-1 mb-3 flex items-center gap-2 bg-bg/90 px-1 py-2 text-sm font-semibold backdrop-blur">
                {g.label === "Today" && <Sparkles size={15} aria-hidden />}
                {g.label}<span className="font-normal text-muted">{g.items.length}</span>
              </h2>
              <ul className="space-y-3">
                {g.items.map(({ job, date }) => <JobRow key={job.id} job={job} company={ready.companyById.get(job.companyId)} now={now} date={date} isNew={g.label === "Today"} />)}
              </ul>
            </section>
          ))}
        </div>
      )}
      <p className="mt-8 text-xs text-muted">Dates come from the company&apos;s posting date when available, otherwise the day this tracker first saw the job. <Link className="underline underline-offset-4" href="/">Browse all jobs</Link></p>
    </>
  );
}

export function RecentJobs() {
  return <Suspense fallback={<Loading />}><Inner /></Suspense>;
}
