"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useData } from "@/lib/data-context";

/** PRD 8.2: warn if the snapshot is older than 48 hours. */
export function StaleBanner() {
  const data = useData();
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const bar = "flex items-center justify-center gap-2 border-b border-line bg-subtle px-4 py-2 text-sm text-fg";
  if (data.status === "error") return <div className={bar}><TriangleAlert size={16} aria-hidden /> Could not load data: {data.message}. Run <code>pnpm fetch:jobs</code>.</div>;
  if (data.status !== "ready" || !now) return null;
  const hours = (now - Date.parse(data.health.generatedAt)) / 3_600_000;
  if (hours < 48) return null;
  return <div className={bar}><TriangleAlert size={16} aria-hidden /> Data is {Math.round(hours / 24)} days old. The daily fetch may be failing. <Link className="underline underline-offset-4" href="/status">Check status</Link></div>;
}
