import { describe, expect, it } from "vitest";
import type { Company, Job, JobAI } from "@jobwatch/core";
import { applyAi, enrichJobs, estimateCostUSD, isPriorityJob, normalizeSkills, type Extractor } from "./index";
import { mergeCompanyJobs } from "../merge";

const mk = (id: string, over: Partial<Job> = {}): Job => ({
  id: `c:${id}`, companyId: "c", title: id, url: "https://x.test/" + id,
  location: { raw: "Bengaluru, India", cities: ["Bengaluru"], countries: ["IN"], remote: "onsite" },
  firstSeenAt: "2026-01-01T00:00:00Z", lastSeenAt: "2026-01-01T00:00:00Z", status: "open", hasDescription: true, ...over,
});
const company: Company = { id: "c", name: "Acme", careerUrl: "https://acme.test", category: "mid-size", tags: [], source: { type: "link-only" } };
const AI: JobAI = { skills: ["Python"], minYears: 3, maxYears: 5, seniority: "mid", remoteIncludesIndia: null, summary: "Builds APIs." };

class Fake implements Extractor {
  calls: string[] = [];
  constructor(private failOn: string[] = []) {}
  async extract(i: { title: string }) {
    this.calls.push(i.title);
    if (this.failOn.includes(i.title)) throw new Error("boom");
    return { ai: AI, usage: { inputTokens: 1000, outputTokens: 100 } };
  }
}
const run = (jobs: Job[], extractor: Extractor, limit?: number) =>
  enrichJobs(jobs, { extractor, limit, descriptions: new Map(jobs.map((j) => [j.id, "<p>desc</p>"])), companies: new Map([["c", company]]) });

describe("isPriorityJob", () => {
  it("is India or unrestricted remote, open only", () => {
    expect(isPriorityJob(mk("in"))).toBe(true);
    expect(isPriorityJob(mk("us", { location: { raw: "Austin", cities: [], countries: ["US"], remote: "onsite" } }))).toBe(false);
    expect(isPriorityJob(mk("rem", { location: { raw: "Remote", cities: [], countries: [], remote: "remote" } }))).toBe(true);
    expect(isPriorityJob(mk("remUS", { location: { raw: "Remote - US", cities: [], countries: ["US"], remote: "remote" }, remoteRestricted: true }))).toBe(false);
    expect(isPriorityJob(mk("closed", { status: "closed" }))).toBe(false);
  });
});

describe("enrichJobs", () => {
  it("only sends priority jobs that have a description and no ai yet", async () => {
    const us = mk("us", { location: { raw: "Austin", cities: [], countries: ["US"], remote: "onsite" } });
    const done = mk("done", { ai: AI });
    const noDesc = mk("nodesc", { hasDescription: false });
    const todo = mk("todo");
    const fake = new Fake();
    const { jobs, stats } = await run([us, done, noDesc, todo], fake);
    expect(fake.calls).toEqual(["todo"]);
    expect(jobs.find((j) => j.id === "c:todo")!.ai).toEqual(AI);
    expect(jobs.find((j) => j.id === "c:us")!.ai).toBeUndefined();
    expect(stats).toMatchObject({ attempted: 1, enriched: 1, failed: 0 });
  });
  it("respects the per-run limit and reports the overflow", async () => {
    const { stats } = await run([mk("a"), mk("b"), mk("c3")], new Fake(), 2);
    expect(stats).toMatchObject({ attempted: 2, skippedOverLimit: 1 });
  });
  it("a failing job never throws and is left un-enriched", async () => {
    const { jobs, stats } = await run([mk("good"), mk("bad")], new Fake(["bad"]));
    expect(stats).toMatchObject({ enriched: 1, failed: 1 });
    expect(jobs.find((j) => j.id === "c:bad")!.ai).toBeUndefined();
  });
  it("sums token usage", async () => {
    const { stats } = await run([mk("a"), mk("b")], new Fake());
    expect(stats.usage).toEqual({ inputTokens: 2000, outputTokens: 200 });
    expect(estimateCostUSD(stats.usage)).toBeGreaterThan(0);
  });
});

describe("applyAi", () => {
  it("fills unknown seniority but never overrides a known one", () => {
    expect(applyAi(mk("a", { seniority: "unknown" }), AI).seniority).toBe("mid");
    expect(applyAi(mk("b", { seniority: "senior" }), AI).seniority).toBe("senior");
  });
  it("uses the remote-includes-India answer to fix the region flag", () => {
    const remote = mk("r", { location: { raw: "Remote", cities: [], countries: [], remote: "remote" } });
    expect(applyAi(remote, { ...AI, remoteIncludesIndia: false }).remoteRestricted).toBe(true);
    expect(applyAi(remote, { ...AI, remoteIncludesIndia: true }).remoteRestricted).toBe(false);
    expect(applyAi(remote, { ...AI, remoteIncludesIndia: null }).remoteRestricted).toBeUndefined();
  });
});

describe("normalizeSkills", () => {
  it("canonicalises, dedupes and caps", () => {
    expect(normalizeSkills(["js", "JavaScript", "react", "ReactJS", "k8s", " Postgres "])).toEqual(["JavaScript", "React", "Kubernetes", "PostgreSQL"]);
    expect(normalizeSkills(Array.from({ length: 30 }, (_, i) => `Tool${i}`))).toHaveLength(12);
  });
});

describe("merge keeps ai across runs", () => {
  it("carries the previous enrichment onto the freshly fetched job", () => {
    const prev = mk("a", { ai: AI });
    const out = mergeCompanyJobs([prev], [mk("a")], "2026-01-02T00:00:00Z");
    expect(out[0]!.ai).toEqual(AI);
  });
});
