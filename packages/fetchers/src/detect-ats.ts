/**
 * Helper for fixing/adding companies (PRD 10): probes the common ATS APIs with slug guesses and prints a
 * ready-to-paste `source` config.
 *   pnpm --filter @jobwatch/fetchers detect-ats "Acme Corp" acme-inc
 */
import { greenhouse } from "./adapters/greenhouse";
import { lever } from "./adapters/lever";
import { ashby } from "./adapters/ashby";
import { workable } from "./adapters/workable";
import { smartrecruiters } from "./adapters/smartrecruiters";
import type { Company, SourceConfig } from "@jobwatch/core";
import type { FetchContext } from "./types";

const ctx: FetchContext = { userAgent: "jobwatch (detect-ats helper)", timeoutMs: 30_000, fetch };
const stub = {} as Company;

function slugs(input: string): string[] {
  const base = input.toLowerCase().replace(/[^a-z0-9 -]/g, "");
  return [...new Set([base.replace(/[ -]+/g, ""), base.replace(/ +/g, "-"), base.split(" ")[0]!, `${base.replace(/[ -]+/g, "")}hq`, `${base.replace(/[ -]+/g, "")}jobs`])].filter(Boolean);
}

const probes: [string, (slug: string) => Promise<number>][] = [
  ["greenhouse", async (s) => (await greenhouse.fetchJobs(stub, { type: "greenhouse", board: s }, ctx)).length],
  ["ashby", async (s) => (await ashby.fetchJobs(stub, { type: "ashby", board: s }, ctx)).length],
  ["lever", async (s) => (await lever.fetchJobs(stub, { type: "lever", company: s }, ctx)).length],
  ["workable", async (s) => (await workable.fetchJobs(stub, { type: "workable", account: s }, ctx)).length],
  ["smartrecruiters", async (s) => (await smartrecruiters.fetchJobs(stub, { type: "smartrecruiters", company: s }, ctx)).length],
];

for (const name of process.argv.slice(2)) {
  let found = false;
  for (const s of slugs(name)) {
    for (const [type, probe] of probes) {
      try {
        const n = await probe(s);
        if (n > 0) {
          const key = { greenhouse: "board", ashby: "board", lever: "company", workable: "account", smartrecruiters: "company" }[type]!;
          console.log(`${name}: ${n} jobs via ${type}\n  source: ${JSON.stringify({ type, [key]: s } satisfies Record<string, string> as unknown as SourceConfig)}`);
          found = true;
          break;
        }
      } catch { /* try next */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    if (found) break;
  }
  if (!found) console.log(`${name}: no ATS match. Keep it { type: "link-only" } or write a custom adapter.`);
}
