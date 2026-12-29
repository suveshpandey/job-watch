"use client";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Company } from "@jobwatch/core";
import { useData } from "@/lib/data-context";
import { CATEGORY_LABELS, relativeTime } from "@/lib/filters";
import { Avatar, Badge, Loading } from "./ui";
import { HealthDot, liveState } from "./CompaniesExplorer";
import { JobsExplorer } from "./JobsExplorer";

export function CompanyDetail({ company }: { company: Company }) {
  const data = useData();
  const h = data.status === "ready" ? data.health.companies.find((x) => x.companyId === company.id) : undefined;
  const count = data.status === "ready" ? data.jobs.filter((j) => j.companyId === company.id && j.status === "open").length : 0;
  const state = liveState(company, h, count);
  return (
    <div>
      <Link href="/companies" className="btn-ghost -ml-3 !py-1.5"><ArrowLeft size={16} aria-hidden /> All companies</Link>
      <header className="mt-4 flex flex-wrap items-center gap-4">
        <Avatar name={company.name} size={56} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold">{company.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge>{CATEGORY_LABELS[company.category] ?? company.category}</Badge>
            {company.tags.map((t) => <Badge key={t} tone="blue">{t}</Badge>)}
            <span className="inline-flex items-center gap-1.5"><HealthDot state={state} />
              {state === "live" && h?.lastSuccessAt ? `Fetched ${relativeTime(Date.parse(h.lastSuccessAt), Date.now())}` : state === "failing" ? `Fetch failing${h?.errorMessage ? `: ${h.errorMessage}` : ""}` : "Link only"}</span>
          </p>
        </div>
        <a href={company.careerUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">Careers page <ArrowUpRight size={15} aria-hidden /></a>
      </header>
      <div className="mt-8">
        {data.status !== "ready" ? <Loading /> : count === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
            No jobs are listed here {state === "link-only" ? "(automatic fetching isn't available for this company)" : "right now"}. Open the <a className="text-fg underline underline-offset-4" href={company.careerUrl} target="_blank" rel="noopener noreferrer">careers page</a> to browse openings.
          </div>
        ) : <Suspense fallback={<Loading />}><JobsExplorer fixedCompany={company.id} /></Suspense>}
      </div>
    </div>
  );
}
