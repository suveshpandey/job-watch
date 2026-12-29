"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BriefcaseBusiness } from "lucide-react";
import { useData } from "@/lib/data-context";
import { recentJobs, relativeTime } from "@/lib/filters";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/", label: "Jobs" },
  { href: "/recent", label: "Recent" },
  { href: "/companies", label: "Companies" },
  { href: "/status", label: "Status" },
  { href: "/resources", label: "Resources" },
];

export function Header() {
  const path = usePathname();
  const data = useData();
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const freshToday = data.status === "ready" && now > 0 ? recentJobs(data.jobs, 86_400_000, data.baseline, now).length : 0;
  const active = (href: string) => (href === "/" ? path === "/" || path.startsWith("/job") : path.startsWith(href));
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-5 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-fg"><BriefcaseBusiness size={15} aria-hidden /></span>
          <span className="hidden sm:inline">JobWatch</span>
        </Link>
        <nav className="flex items-center gap-0.5" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${active(n.href) ? "bg-subtle text-fg" : "text-muted hover:text-fg"}`}>
              {n.label}
              {n.href === "/recent" && freshToday > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-fg">{freshToday}</span>}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-xs text-muted">
          {data.status === "ready" && now > 0 && (
            <span className="hidden sm:inline" title={new Date(data.health.generatedAt).toLocaleString()}>Updated {relativeTime(Date.parse(data.health.generatedAt), now)}</span>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
