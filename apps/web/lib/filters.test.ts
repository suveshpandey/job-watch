import { describe, expect, it } from "vitest";
import type { Job } from "@jobwatch/core";
import { applyFilters, DEFAULT_LOC, isNewJob, jobDate, matchesLocation, parseFilters, serializeFilters, sortJobs } from "./filters";

const mk = (id: string, over: Partial<Job> = {}): Job => ({
  id, companyId: "acme", title: id, url: "https://x.test",
  location: { raw: "", cities: [], countries: [], remote: "unknown" },
  firstSeenAt: "2026-01-01T00:00:00Z", lastSeenAt: "2026-01-01T00:00:00Z", status: "open", hasDescription: false, ...over,
});
const india = mk("india", { location: { raw: "Pune, India", cities: ["Pune"], countries: ["IN"], remote: "onsite" } });
const remote = mk("remote", { location: { raw: "Remote", cities: [], countries: [], remote: "remote" } });
const remoteUS = mk("remoteUS", { location: { raw: "Remote - US", cities: [], countries: ["US"], remote: "remote" }, remoteRestricted: true });
const us = mk("us", { location: { raw: "Austin, TX", cities: ["Austin"], countries: ["US"], remote: "onsite" } });
const ctx = { baseline: Date.parse("2026-01-01T00:00:00Z"), now: Date.parse("2026-01-10T00:00:00Z"), categoryOf: () => "mid-size" };

describe("URL state", () => {
  it("defaults to India + Remote when no loc param", () => {
    expect(parseFilters(new URLSearchParams("")).loc).toEqual(DEFAULT_LOC);
  });
  it("loc=all clears the location filter", () => {
    expect(parseFilters(new URLSearchParams("loc=all")).loc).toEqual([]);
  });
  it("round-trips filters", () => {
    const f = parseFilters(new URLSearchParams("q=ai&loc=in&role=backend,frontend&posted=7d&company=stripe"));
    expect(parseFilters(new URLSearchParams(serializeFilters(f)))).toEqual(f);
  });
  it("omits defaults from the URL", () => {
    expect(serializeFilters(parseFilters(new URLSearchParams("")))).toBe("");
  });
});

describe("location filter", () => {
  it("India chip matches India jobs only", () => {
    expect([india, remote, us].filter((j) => matchesLocation(j, ["in"])).map((j) => j.id)).toEqual(["india"]);
  });
  it("Remote chip excludes region-limited remote", () => {
    expect([remote, remoteUS].filter((j) => matchesLocation(j, ["remote"])).map((j) => j.id)).toEqual(["remote"]);
  });
  it("default (India + Remote) is a union; empty means everything", () => {
    expect([india, remote, remoteUS, us].filter((j) => matchesLocation(j, DEFAULT_LOC)).map((j) => j.id)).toEqual(["india", "remote"]);
    expect([india, us].filter((j) => matchesLocation(j, [])).length).toBe(2);
  });
});

describe("applyFilters", () => {
  const f = (qs: string) => parseFilters(new URLSearchParams(qs));
  it("hides closed jobs", () => {
    expect(applyFilters([mk("a", { status: "closed" })], f("loc=all"), ctx)).toHaveLength(0);
  });
  it("filters by role and seniority", () => {
    const a = mk("a", { roleFamily: "backend", seniority: "senior" });
    const b = mk("b", { roleFamily: "frontend", seniority: "senior" });
    expect(applyFilters([a, b], f("loc=all&role=backend"), ctx).map((j) => j.id)).toEqual(["a"]);
    expect(applyFilters([a, b], f("loc=all&level=entry"), ctx)).toHaveLength(0);
  });
  it("posted filter ignores jobs with no reliable date", () => {
    const seed = mk("seed"); // first seen at baseline, no postedAt => unknown date
    const fresh = mk("fresh", { postedAt: "2026-01-09T00:00:00Z" });
    expect(applyFilters([seed, fresh], f("loc=all&posted=3d"), ctx).map((j) => j.id)).toEqual(["fresh"]);
    expect(applyFilters([seed, fresh], f("loc=all"), ctx)).toHaveLength(2);
  });
});

describe("dates + sort + new badge", () => {
  it("seed-run jobs without postedAt have no date and are never 'new'", () => {
    const seed = mk("seed");
    expect(jobDate(seed, ctx.baseline)).toBeUndefined();
    expect(isNewJob(seed, ctx.baseline, ctx.now)).toBe(false);
  });
  it("jobs first seen after the seed run, within 36h of the snapshot, are new", () => {
    const later = mk("later", { firstSeenAt: "2026-01-09T20:00:00Z" });
    expect(isNewJob(later, ctx.baseline, ctx.now)).toBe(true);
  });
  it("sorts newest first, undated last", () => {
    const a = mk("a", { postedAt: "2026-01-05T00:00:00Z" });
    const b = mk("b", { postedAt: "2026-01-08T00:00:00Z" });
    const c = mk("c");
    expect(sortJobs([c, a, b], "newest", { baseline: ctx.baseline, nameOf: (x) => x }).map((j) => j.id)).toEqual(["b", "a", "c"]);
  });
});

import { dayLabel, groupByDay, recentJobs } from "./filters";

describe("recent jobs", () => {
  const NOW = Date.parse("2026-01-10T15:00:00");
  const h = (hoursAgo: number) => new Date(NOW - hoursAgo * 3_600_000).toISOString();
  const baseline = Date.parse("2026-01-01T00:00:00Z");

  it("keeps only dated, open jobs inside the window, newest first", () => {
    const jobs = [
      mk("old", { postedAt: h(100) }), mk("a", { postedAt: h(2) }), mk("b", { postedAt: h(20) }),
      mk("undated"), mk("closed", { postedAt: h(1), status: "closed" }),
    ];
    expect(recentJobs(jobs, 24 * 3_600_000, baseline, NOW).map((r) => r.job.id)).toEqual(["a", "b"]);
  });
  it("labels days relative to now", () => {
    expect(dayLabel(NOW - 3_600_000, NOW)).toBe("Today");
    expect(dayLabel(NOW - 24 * 3_600_000, NOW)).toBe("Yesterday");
    expect(dayLabel(NOW - 5 * 24 * 3_600_000, NOW)).not.toMatch(/Today|Yesterday/);
  });
  it("groups consecutive items by day", () => {
    const items = [{ date: NOW - 1000 }, { date: NOW - 2000 }, { date: NOW - 25 * 3_600_000 }];
    expect(groupByDay(items, NOW).map((g) => [g.label, g.items.length])).toEqual([["Today", 2], ["Yesterday", 1]]);
  });
});

import { expBucket, yearsLabel } from "./filters";

describe("AI filters", () => {
  const ai = (skills: string[], minYears: number | null, maxYears: number | null = null) =>
    ({ skills, minYears, maxYears, seniority: null, remoteIncludesIndia: null, summary: "" });
  const f = (qs: string) => parseFilters(new URLSearchParams(qs));
  const a = mk("a", { ai: ai(["Python", "React"], 3, 5) });
  const b = mk("b", { ai: ai(["Python"], 1) });
  const c = mk("c"); // no ai data

  it("tech stack requires ALL selected skills", () => {
    expect(applyFilters([a, b, c], f("loc=all&skill=Python"), ctx).map((j) => j.id)).toEqual(["a", "b"]);
    expect(applyFilters([a, b, c], f("loc=all&skill=Python,React"), ctx).map((j) => j.id)).toEqual(["a"]);
  });
  it("experience buckets use the AI minimum years; unknown jobs are excluded while active", () => {
    expect(expBucket(a)).toBe("3-5");
    expect(expBucket(b)).toBe("0-2");
    expect(expBucket(mk("d", { ai: ai([], 8) }))).toBe("6+");
    expect(expBucket(c)).toBeUndefined();
    expect(applyFilters([a, b, c], f("loc=all&exp=0-2"), ctx).map((j) => j.id)).toEqual(["b"]);
  });
  it("labels years and round-trips the URL", () => {
    expect(yearsLabel(a)).toBe("3-5 yrs");
    expect(yearsLabel(mk("e", { ai: ai([], 4) }))).toBe("4+ yrs");
    const s = f("skill=Go,Python&exp=3-5");
    expect(parseFilters(new URLSearchParams(serializeFilters(s)))).toEqual(s);
  });
});
