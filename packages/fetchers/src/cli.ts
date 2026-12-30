import path from "node:path";
import { fileURLToPath } from "node:url";
import { companies } from "@jobwatch/companies";
import { run } from "./runner";
import { JsonFileSink } from "./sinks/json";
import { AnthropicExtractor, DEFAULT_MODEL, estimateCostUSD } from "./enrich";

// Usage: pnpm fetch:jobs [--only=stripe,figma] [--mode=swe|all] [--dry] [--no-ai] [--ai-limit=400]
// AI enrichment runs only when ANTHROPIC_API_KEY (or ANTHROPIC_AUTH_TOKEN) is set. Model: ENRICH_MODEL (default haiku).
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? "true"]));
const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../data");
const only = args.only?.split(",");
const mode = (args.mode as "swe" | "all") ?? "swe";
const MAX_FAILURE_RATE = 0.4;

const hasKey = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const useAi = args["no-ai"] !== "true" && hasKey;
if (!useAi) console.log(args["no-ai"] === "true" ? "AI enrichment disabled (--no-ai)." : "AI enrichment skipped: no ANTHROPIC_API_KEY set.");
const model = process.env.ENRICH_MODEL || DEFAULT_MODEL;

const sink = new JsonFileSink(dataDir);
const prev = await sink.readPrev();
const list = only ? companies.filter((c) => only.includes(c.id)) : companies;

console.log(`Fetching ${list.length} companies (mode=${mode})...`);
const result = await run({
  companies: list, prev, mode,
  enrich: useAi ? { extractor: new AnthropicExtractor(model), limit: Number(args["ai-limit"] ?? 400), log: (m) => console.warn(m) } : undefined,
  onProgress: (h) => console.log(`${h.lastStatus.padEnd(8)} ${h.companyId.padEnd(18)} ${String(h.jobCount).padStart(5)} kept / ${h.rawCount ?? "-"} raw ${h.errorMessage ?? ""}`),
});

// With --only, keep other companies' previous jobs and health intact
const keepJobs = only ? prev.jobs.filter((j) => !only.includes(j.companyId)) : [];
const keepHealth = only ? prev.health.filter((h) => !only.includes(h.companyId)) : [];
const jobs = [...keepJobs, ...result.jobs];
const health = { ...result.health, companies: [...keepHealth, ...result.health.companies] };

if (args.dry) { console.log("dry run: nothing written"); process.exit(0); }
// descriptions: fresh ones from this run + existing files for untouched companies are retained by re-reading is not needed:
// we only prune files for job ids that no longer exist, so pass the union of ids via fresh descriptions + kept jobs.
await sink.write({ jobs, companies, health, descriptions: result.descriptions, keepDescriptionIds: new Set(jobs.filter((j) => j.hasDescription).map((j) => j.id)) });

const open = jobs.filter((j) => j.status === "open");
console.log(`\nDone in ${(result.health.runDurationMs / 1000).toFixed(1)}s. ${open.length} open jobs (${jobs.length - open.length} closed) across ${new Set(open.map((j) => j.companyId)).size} companies.`);
console.log("Summary:", result.health.summary);
if (result.enrichStats) {
  const e = result.enrichStats;
  console.log(`AI enrichment (${model}): ${e.enriched}/${e.attempted} jobs enriched, ${e.failed} failed, ${e.skippedOverLimit} over limit. ` +
    `${e.usage.inputTokens} in / ${e.usage.outputTokens} out tokens, about $${estimateCostUSD(e.usage).toFixed(3)}.`);
}
if (result.failureRate > MAX_FAILURE_RATE) {
  console.error(`Failure rate ${(result.failureRate * 100).toFixed(0)}% exceeds ${MAX_FAILURE_RATE * 100}%: systemic problem.`);
  process.exit(1);
}
