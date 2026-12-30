"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Building2, Clock, MapPin, Sparkles } from "lucide-react";
import { useData } from "@/lib/data-context";
import { dataSource } from "@/lib/datasource";
import { ROLE_LABELS, SENIORITY_LABELS, jobDate, relativeTime, yearsLabel } from "@/lib/filters";
import { Avatar, Badge, EmptyState, Loading } from "./ui";

export function JobDetail() {
  const id = useSearchParams().get("id");
  const data = useData();
  const [html, setHtml] = useState<string | null | undefined>(undefined);
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const job = data.status === "ready" ? data.jobs.find((j) => j.id === id) : undefined;

  useEffect(() => {
    setHtml(undefined);
    if (job?.hasDescription) dataSource.getJobDescription(job.id).then((d) => setHtml(d?.html ?? null));
    else setHtml(null);
  }, [job?.id, job?.hasDescription]);

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <EmptyState title="Could not load data">{data.message}</EmptyState>;
  if (!job) return <EmptyState title="Job not found">It may have been closed or removed. <Link className="underline underline-offset-4" href="/">Back to jobs</Link></EmptyState>;

  const company = data.companyById.get(job.companyId);
  const date = jobDate(job, data.baseline);
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/" className="btn-ghost -ml-3 !py-1.5"><ArrowLeft size={16} aria-hidden /> All jobs</Link>
      <header className="mt-4 flex items-start gap-4">
        <Avatar name={company?.name ?? job.companyId} size={52} />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight">{job.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <Link href={`/companies/${job.companyId}`} className="inline-flex items-center gap-1.5 font-medium text-fg/80 hover:underline hover:underline-offset-4"><Building2 size={14} aria-hidden />{company?.name ?? job.companyId}</Link>
            {job.location.raw && <span className="inline-flex items-center gap-1.5"><MapPin size={14} aria-hidden />{job.location.raw}</span>}
            {date !== undefined && now > 0 && <span className="inline-flex items-center gap-1.5"><Clock size={14} aria-hidden />{job.postedAt ? "Posted" : "First seen"} {relativeTime(date, now)}</span>}
          </p>
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {job.location.remote === "remote" && <Badge tone="blue">{job.remoteRestricted ? "Remote (region-limited)" : "Remote"}</Badge>}
        {job.location.remote === "hybrid" && <Badge tone="blue">Hybrid</Badge>}
        {job.location.remote === "onsite" && <Badge>Onsite</Badge>}
        {job.roleFamily && job.roleFamily !== "other" && <Badge>{ROLE_LABELS[job.roleFamily]}</Badge>}
        {job.seniority && job.seniority !== "unknown" && <Badge>{SENIORITY_LABELS[job.seniority]}</Badge>}
        {job.employmentType && job.employmentType !== "unknown" && <Badge>{job.employmentType}</Badge>}
        {job.department && job.department.toLowerCase() !== (ROLE_LABELS[job.roleFamily ?? "other"] ?? "").toLowerCase() && <Badge>{job.department}</Badge>}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn-primary !px-5 !py-2.5">Apply on {company?.name ?? "company site"} <ArrowUpRight size={16} aria-hidden /></a>
        {company && <a href={company.careerUrl} target="_blank" rel="noopener noreferrer" className="btn-outline !px-5 !py-2.5">Careers page <ArrowUpRight size={16} aria-hidden /></a>}
      </div>

      {job.ai && (
        <section className="card mt-8 p-5" aria-label="AI summary">
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted"><Sparkles size={14} aria-hidden /> At a glance <span className="normal-case tracking-normal">(AI-extracted, may contain mistakes)</span></p>
          {job.ai.summary && <p className="mt-2 text-fg/90">{job.ai.summary}</p>}
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            {yearsLabel(job) && <div><dt className="text-muted">Experience</dt><dd className="font-medium">{yearsLabel(job)}</dd></div>}
            {job.ai.remoteIncludesIndia !== null && job.location.remote !== "onsite" && <div><dt className="text-muted">Remote from India</dt><dd className="font-medium">{job.ai.remoteIncludesIndia ? "Yes" : "No"}</dd></div>}
          </dl>
          {job.ai.skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{job.ai.skills.map((sk) => <Badge key={sk} tone="blue">{sk}</Badge>)}</div>}
        </section>
      )}

      <section className="card mt-8 p-6 sm:p-8">
        {html === undefined && <Loading />}
        {typeof html === "string" && <div className="job-html" dangerouslySetInnerHTML={{ __html: html }} />}
        {html === null && (
          <div>
            {job.descriptionSnippet && <p className="mb-3 text-fg/80">{job.descriptionSnippet}</p>}
            <p className="text-sm text-muted">Full description is not available for this listing. <a className="inline-flex items-center gap-1 text-fg underline underline-offset-4" href={job.url} target="_blank" rel="noopener noreferrer">View it on the company site <ArrowUpRight size={14} aria-hidden /></a></p>
          </div>
        )}
      </section>
    </article>
  );
}
