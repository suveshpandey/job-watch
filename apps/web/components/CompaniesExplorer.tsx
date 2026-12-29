"use client";
import { useMemo, useState } from "react";
import type { Company, CompanyHealth } from "@jobwatch/core";
import { useData } from "@/lib/data-context";
import { CATEGORY_LABELS } from "@/lib/filters";
import { Avatar, Badge, Chip, EmptyState, Loading } from "./ui";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";

export type LiveState = "live" | "link-only" | "failing";

export function liveState(c: Company, h?: CompanyHealth, count = 0): LiveState {
  if (c.source.type === "link-only" || !h || h.lastStatus === "skipped") return "link-only";
  if (h.lastStatus === "ok") return "live";
  return count > 0 ? "failing" : "failing";
}

export function HealthDot({ state }: { state: LiveState }) {
  const cls = { live: "bg-emerald-500", "link-only": "bg-muted/50", failing: "bg-red-500" }[state];
  const label = { live: "Fetching OK", "link-only": "Link only", failing: "Fetch failing" }[state];
  return <span title={label} aria-label={label} className={`inline-block h-2.5 w-2.5 rounded-full ${cls}`} />;
}

export function CompaniesExplorer() {
  const data = useData();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [state, setState] = useState<string>("all");
  const [tag, setTag] = useState<string>("all");

  const rows = useMemo(() => {
    if (data.status !== "ready") return [];
    const counts = new Map<string, number>();
    for (const j of data.jobs) if (j.status === "open") counts.set(j.companyId, (counts.get(j.companyId) ?? 0) + 1);
    const hm = new Map(data.health.companies.map((h) => [h.companyId, h]));
    return data.companies.map((c) => ({ c, count: counts.get(c.id) ?? 0, state: liveState(c, hm.get(c.id), counts.get(c.id) ?? 0) }));
  }, [data]);

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <EmptyState title="Could not load companies">{data.message}</EmptyState>;

  const tags = [...new Set(data.companies.flatMap((c) => c.tags))].sort();
  const cats = [...new Set(data.companies.map((c) => c.category))];
  const shown = rows
    .filter((r) => r.c.name.toLowerCase().includes(q.toLowerCase()))
    .filter((r) => cat === "all" || r.c.category === cat)
    .filter((r) => state === "all" || r.state === state)
    .filter((r) => tag === "all" || r.c.tags.includes(tag))
    .sort((a, b) => b.count - a.count || a.c.name.localeCompare(b.c.name));

  const sel = "field";
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies…" aria-label="Search companies" className={`${sel} w-full pl-9`} /></div>
        <select className={sel} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="all">All types</option>{cats.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c] ?? c}</option>)}
        </select>
        <select className={sel} value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag">
          <option value="all">All tags</option>{tags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[["all", "All"], ["live", "Live listings"], ["link-only", "Link only"], ["failing", "Failing"]].map(([v, l]) => <Chip key={v} active={state === v} onClick={() => setState(v!)}>{l}</Chip>)}
      </div>
      <p className="mt-4 text-sm text-muted">{shown.length} companies</p>
      {shown.length === 0 ? <div className="mt-4"><EmptyState title="No companies match" /></div> : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ c, count, state: st }) => (
            <li key={c.id} className="card flex flex-col p-4 transition-colors hover:border-fg/25">
              <div className="flex items-center gap-3">
                <Avatar name={c.name} />
                <div className="min-w-0 flex-1">
                  <Link href={`/companies/${c.id}`} className="block truncate font-semibold hover:underline hover:underline-offset-4">{c.name}</Link>
                  <p className="text-xs text-muted">{CATEGORY_LABELS[c.category] ?? c.category}</p>
                </div>
                <HealthDot state={st} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {st === "link-only" ? <Badge>Link only</Badge> : <Badge tone={st === "live" ? "green" : "red"}>{count} open {count === 1 ? "job" : "jobs"}</Badge>}
                {c.tags.map((t) => <Badge key={t} tone="blue">{t}</Badge>)}
              </div>
              <div className="mt-4 flex gap-2">
                {count > 0 && <Link href={`/companies/${c.id}`} className="btn-outline">View jobs</Link>}
                <a href={c.careerUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">Careers page <ArrowUpRight size={15} aria-hidden /></a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
