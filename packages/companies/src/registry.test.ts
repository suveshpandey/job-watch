import { describe, expect, it } from "vitest";
import { Company } from "@jobwatch/core";
import { companies } from "./index";

describe("company registry", () => {
  it("every entry is valid and has a careerUrl", () => {
    for (const c of companies) expect(() => Company.parse(c), c.id).not.toThrow();
  });
  it("ids are unique", () => {
    const ids = companies.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
