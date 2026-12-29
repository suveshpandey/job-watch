"use client";
import { useMemo, useState } from "react";
import { useData } from "@/lib/data-context";
import { relativeTime } from "@/lib/filters";
import { Badge, Chip, EmptyState, Loading } from "./ui";
import Link from "next/link";

const TONE = { ok: "green", empty: "amber", error: "red", blocked: "red", skipped: "gray" } as const;
const ORDER = { error: 0, blocked: 1, empty: 2, ok: 3, skipped: 4 } as const;

export function StatusTable() {
  const data = useData();
  const [filter, setFilter] = useState("all");
  const rows = useMemo(() => {
    if (data.status !== "ready") return [];
    const byId = new Map(data.companies.map((c) => [c.id, c]));
    return data.health.companies
      .map((h) => ({ h, c: byId.get(h.companyId) }))
      .filter((r) => r.c)
      .sort((a, b) => ORDER[a.h.lastStatus] - ORDER[b.h.lastStatus] || (a.c!.name).localeCompare(b.c!.name));
  }, [data]);
  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <EmptyState title="Could not load status">{data.message}</EmptyState>;
  const s = data.health.summary;
  const now = Date.now();
  const tiles = [
    ["Companies", data.companies.length, "gray"], ["Live", s.ok, "green"], ["Link only", s.linkOnly, "gray"],
    ["Failing", s.error + s.blocked + s.empty, s.error + s.blocked + s.empty ? "red" : "gray"],
  ] as const;
  const shown = rows.filter((r) => filter === "all" || (filter === "failing" ? ["error", "blocked", "empty"].includes(r.h.lastStatus) : r.h.lastStatus === filter));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([l, n, tone]) => (
          <div key={l} className="card p-4">
            <p className="text-sm text-muted">{l}</p><p className={`mt-1 text-3xl font-semibold ${tone === "red" ? "text-red-600 dark:text-red-400" : ""}`}>{n}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">Last run: {new Date(data.health.generatedAt).toLocaleString()} · took {Math.round(data.health.runDurationMs / 1000)}s</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {[["all", "All"], ["failing", "Failing"], ["ok", "OK"], ["skipped", "Link only"]].map(([v, l]) => <Chip key={v} active={filter === v} onClick={() => setFilter(v!)}>{l}</Chip>)}
      </div>
      <div className="mt-4 card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-subtle text-xs uppercase text-muted"><tr>
            {["Company", "Source", "Status", "Jobs", "Last success", "Failures", "Error"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-line bg-surface">
            {shown.map(({ h, c }) => (
              <tr key={h.companyId}>
                <td className="px-3 py-2 font-medium"><Link className="hover:underline" href={`/companies/${c!.id}`}>{c!.name}</Link></td>
                <td className="px-3 py-2 text-muted">{h.sourceType}</td>
                <td className="px-3 py-2"><Badge tone={TONE[h.lastStatus]}>{h.lastStatus === "skipped" ? "link only" : h.lastStatus}</Badge></td>
                <td className="px-3 py-2">{h.lastStatus === "skipped" ? "-" : `${h.jobCount}${h.rawCount !== undefined ? ` / ${h.rawCount}` : ""}`}</td>
                <td className="px-3 py-2 text-muted">{h.lastSuccessAt ? relativeTime(Date.parse(h.lastSuccessAt), now) : "-"}</td>
                <td className="px-3 py-2">{h.consecutiveFailures || "-"}</td>
                <td className="max-w-xs truncate px-3 py-2 text-red-600 dark:text-red-400" title={h.errorMessage}>{h.errorMessage ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">Jobs = kept after the software-engineering filter / raw jobs returned by the source.</p>
    </>
  );
}
