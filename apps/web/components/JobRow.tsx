"use client";
import Link from "next/link";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import type { Company, Job } from "@jobwatch/core";
import { Avatar, Badge } from "./ui";
import { ROLE_LABELS, SENIORITY_LABELS, relativeTime, yearsLabel } from "@/lib/filters";

export function locationLabel(j: Job): string {
  const l = j.location;
  if (l.raw) return l.raw.length > 70 ? l.raw.slice(0, 67) + "…" : l.raw;
  if (l.remote === "remote") return "Remote";
  return "Location not specified";
}

export function JobRow({ job, company, isNew, date, now }: { job: Job; company?: Company; isNew: boolean; date?: number; now: number }) {
  const name = company?.name ?? job.companyId;
  const m = job.location.remote;
  return (
    <li className="card flex gap-4 p-4 transition-colors hover:border-fg/25">
      <Avatar name={name} size={40} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/job?id=${encodeURIComponent(job.id)}`} className="font-medium leading-snug tracking-tight hover:underline hover:underline-offset-4">{job.title}</Link>
          {isNew && <Badge tone="blue">New</Badge>}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
          <Link href={`/companies/${job.companyId}`} className="font-medium text-fg/80 hover:underline hover:underline-offset-4">{name}</Link>
          <span className="inline-flex items-center gap-1"><MapPin size={13} aria-hidden />{locationLabel(job)}</span>
          {date !== undefined && <span className="inline-flex items-center gap-1"><Clock size={13} aria-hidden />{relativeTime(date, now)}</span>}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {m === "remote" && <Badge tone="blue">{job.remoteRestricted ? "Remote (region-limited)" : "Remote"}</Badge>}
          {m === "hybrid" && <Badge tone="blue">Hybrid</Badge>}
          {job.roleFamily && job.roleFamily !== "other" && <Badge>{ROLE_LABELS[job.roleFamily]}</Badge>}
          {job.seniority && job.seniority !== "unknown" && <Badge>{SENIORITY_LABELS[job.seniority]}</Badge>}
          {yearsLabel(job) && <Badge>{yearsLabel(job)}</Badge>}
          {job.ai?.skills.slice(0, 3).map((sk) => <Badge key={sk} tone="blue">{sk}</Badge>)}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 self-center">
        <Link href={`/job?id=${encodeURIComponent(job.id)}`} className="btn-outline hidden sm:inline-flex">Details</Link>
        <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn-primary">Apply <ArrowUpRight size={15} aria-hidden /></a>
      </div>
    </li>
  );
}
