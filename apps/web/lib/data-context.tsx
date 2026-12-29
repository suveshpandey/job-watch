"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Company, HealthReport, Job } from "@jobwatch/core";
import { dataSource } from "./datasource";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; jobs: Job[]; companies: Company[]; health: HealthReport; companyById: Map<string, Company>; baseline: number };

const Ctx = createContext<State>({ status: "loading" });
export const useData = () => useContext(Ctx);

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    Promise.all([dataSource.getJobs(), dataSource.getCompanies(), dataSource.getHealth()])
      .then(([jobs, companies, health]) => {
        // earliest firstSeenAt marks the initial seeding run; jobs seen then are not "new"
        const baseline = jobs.reduce((m, j) => Math.min(m, Date.parse(j.firstSeenAt)), Infinity);
        setState({ status: "ready", jobs, companies, health, companyById: new Map(companies.map((c) => [c.id, c])), baseline });
      })
      .catch((e) => setState({ status: "error", message: String(e.message ?? e) }));
  }, []);
  const value = useMemo(() => state, [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
