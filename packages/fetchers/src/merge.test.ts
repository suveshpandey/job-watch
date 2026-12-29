import { describe, expect, it } from "vitest";
import type { Job } from "@jobwatch/core";
import { mergeCompanyJobs } from "./merge";

const job = (id: string, over: Partial<Job> = {}): Job => ({
  id: `c:${id}`, companyId: "c", title: id, url: "https://x.test/" + id,
  location: { raw: "", cities: [], countries: [], remote: "unknown" },
  firstSeenAt: "2026-01-01T00:00:00Z", lastSeenAt: "2026-01-01T00:00:00Z", status: "open", hasDescription: false, missedRuns: 0, ...over,
});
const NOW = "2026-01-02T00:00:00Z";

describe("mergeCompanyJobs", () => {
  it("keeps firstSeenAt for known jobs and stamps new ones", () => {
    const out = mergeCompanyJobs([job("a")], [job("a", { firstSeenAt: NOW }), job("b", { firstSeenAt: NOW })], NOW);
    expect(out.find((j) => j.id === "c:a")!.firstSeenAt).toBe("2026-01-01T00:00:00Z");
    expect(out.find((j) => j.id === "c:b")!.firstSeenAt).toBe(NOW);
    expect(out.every((j) => j.lastSeenAt === NOW)).toBe(true);
  });
  it("closes a missing job only after two consecutive misses", () => {
    const run1 = mergeCompanyJobs([job("a")], [], NOW);
    expect(run1[0]).toMatchObject({ status: "open", missedRuns: 1 });
    const run2 = mergeCompanyJobs(run1, [], NOW);
    expect(run2[0]).toMatchObject({ status: "closed", missedRuns: 2 });
  });
  it("reopens a job that reappears", () => {
    const missed = mergeCompanyJobs([job("a")], [], NOW);
    const back = mergeCompanyJobs(missed, [job("a")], NOW);
    expect(back[0]).toMatchObject({ status: "open", missedRuns: 0 });
  });
  it("drops closed jobs after 30 days", () => {
    const old = job("a", { status: "closed", missedRuns: 5, lastSeenAt: "2025-11-01T00:00:00Z" });
    expect(mergeCompanyJobs([old], [], NOW)).toHaveLength(0);
  });
});
