import { describe, expect, it } from "vitest";
import { mapGreenhouse } from "./greenhouse";
import { mapLever } from "./lever";
import { mapAshby } from "./ashby";
import { mapWorkable } from "./workable";
import { mapSmartRecruiters } from "./smartrecruiters";
import { mapWorkday } from "./workday";
import { mapEightfold } from "./eightfold";
import { mapAmazon } from "./custom/amazon";

// Small hand-trimmed fixtures that mirror each provider's real response shape.
describe("adapter mappers", () => {
  it("greenhouse", () => {
    const [j] = mapGreenhouse({ jobs: [{ id: 123, title: "Software Engineer", absolute_url: "https://boards.greenhouse.io/x/jobs/123", location: { name: "Remote, India" }, updated_at: "2026-01-01T00:00:00Z", content: "&lt;p&gt;Hi&lt;/p&gt;", departments: [{ name: "Eng" }] }] });
    expect(j).toMatchObject({ sourceJobId: "123", title: "Software Engineer", locationRaw: "Remote, India", department: "Eng" });
  });
  it("greenhouse rejects an unexpected shape", () => {
    expect(() => mapGreenhouse({ nope: true })).toThrow();
  });
  it("lever", () => {
    const [j] = mapLever([{ id: "abc", text: "Backend Engineer", hostedUrl: "https://jobs.lever.co/x/abc", createdAt: 1767225600000, categories: { location: "Hyderabad", team: "Eng", commitment: "Full-time" }, workplaceType: "remote" }]);
    expect(j).toMatchObject({ sourceJobId: "abc", locationRaw: "Hyderabad", isRemote: true });
    expect(j!.postedAt).toMatch(/^2026-01-01/);
  });
  it("ashby skips unlisted jobs", () => {
    const jobs = mapAshby({ jobs: [
      { id: "1", title: "AI Engineer", jobUrl: "https://jobs.ashbyhq.com/x/1", location: "Bengaluru", isRemote: false, isListed: true },
      { id: "2", title: "Hidden", jobUrl: "https://jobs.ashbyhq.com/x/2", isListed: false },
    ] });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.title).toBe("AI Engineer");
  });
  it("workable", () => {
    const [j] = mapWorkable({ jobs: [{ title: "Dev", shortcode: "A1", url: "https://apply.workable.com/x/j/A1", city: "Pune", country: "India", telecommuting: false }] });
    expect(j).toMatchObject({ sourceJobId: "A1", locationRaw: "Pune, India" });
  });
  it("smartrecruiters builds the public job url", () => {
    const { jobs, total } = mapSmartRecruiters({ totalFound: 1, content: [{ id: "99", name: "Engineer", location: { city: "Mumbai", country: "in" } }] }, "acme");
    expect(total).toBe(1);
    expect(jobs[0]).toMatchObject({ url: "https://jobs.smartrecruiters.com/acme/99", locationRaw: "Mumbai, IN" });
  });
  it("workday builds the job url from host/site/externalPath", () => {
    const { jobs } = mapWorkday({ total: 1, jobPostings: [{ title: "Software Engineer", externalPath: "/job/India/Software-Engineer_JR1", locationsText: "India, Pune", bulletFields: ["JR1"] }] }, { type: "workday", host: "x.wd1.myworkdayjobs.com", tenant: "x", site: "Ext" });
    expect(jobs[0]).toMatchObject({ sourceJobId: "JR1", url: "https://x.wd1.myworkdayjobs.com/en-US/Ext/job/India/Software-Engineer_JR1" });
  });
  it("eightfold", () => {
    const { jobs, total } = mapEightfold({ count: 1, positions: [{ id: 7, name: "Software Engineer", location: "Remote", t_create: 1767225600, canonicalPositionUrl: "https://x.test/7" }] }, { type: "eightfold", host: "x.test", domain: "x.com" });
    expect(total).toBe(1);
    expect(jobs[0]).toMatchObject({ sourceJobId: "7", url: "https://x.test/7" });
  });
  it("amazon", () => {
    const [j] = mapAmazon({ jobs: [{ id_icims: "1", title: "SDE II", job_path: "/en/jobs/1/sde", normalized_location: "Bengaluru, KA, IND", description: "<p>x</p>", posted_date: "January 1, 2026" }] });
    expect(j).toMatchObject({ sourceJobId: "1", url: "https://www.amazon.jobs/en/jobs/1/sde" });
  });
});
