import { describe, expect, it } from "vitest";
import type { Company } from "@jobwatch/core";
import { normalizeJob } from "./index";
import { sanitizeDescription, unescapeIfEscaped } from "./text";

const company: Company = { id: "acme", name: "Acme", careerUrl: "https://acme.test/jobs", category: "mid-size", tags: [], source: { type: "link-only" } };
const NOW = "2026-01-01T00:00:00Z";

describe("normalizeJob", () => {
  it("builds a stable id and normalized fields", () => {
    const n = normalizeJob(company, { sourceJobId: "42", title: "Senior Backend Engineer", url: "https://acme.test/42", locationRaw: "Bengaluru, India", descriptionHtml: "<p>Hello</p>" }, NOW)!;
    expect(n.job.id).toBe("acme:42");
    expect(n.job.roleFamily).toBe("backend");
    expect(n.job.seniority).toBe("senior");
    expect(n.job.location.countries).toContain("IN");
    expect(n.job.hasDescription).toBe(true);
    expect(n.description?.html).toContain("Hello");
  });
  it("filters non-engineering roles in swe mode but keeps them in all mode", () => {
    const raw = { sourceJobId: "1", title: "Account Executive", url: "https://acme.test/1", locationRaw: "" };
    expect(normalizeJob(company, raw, NOW, "swe")).toBeNull();
    expect(normalizeJob(company, raw, NOW, "all")).not.toBeNull();
  });
});

describe("description sanitizing", () => {
  it("strips scripts, handlers and iframes", () => {
    const out = sanitizeDescription('<p onclick="x()">Hi</p><script>alert(1)</script><iframe src="//e"></iframe><a href="javascript:alert(1)">bad</a>');
    expect(out).not.toMatch(/script|onclick|iframe|javascript:/i);
    expect(out).toContain("Hi");
  });
  it("decodes entity-escaped HTML (Greenhouse)", () => {
    expect(unescapeIfEscaped("&lt;p&gt;Hello&lt;/p&gt;")).toBe("<p>Hello</p>");
    expect(sanitizeDescription("&lt;p&gt;Hello&lt;/p&gt;")).toBe("<p>Hello</p>");
  });
  it("makes links safe", () => {
    expect(sanitizeDescription('<a href="https://x.test">x</a>')).toContain('rel="noopener noreferrer"');
  });
});
