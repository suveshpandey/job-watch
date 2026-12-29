import { describe, expect, it } from "vitest";
import { parseLocation } from "./location";

describe("parseLocation", () => {
  it("detects India cities and country", () => {
    const l = parseLocation("Bengaluru, Karnataka, India");
    expect(l.countries).toContain("IN");
    expect(l.cities).toContain("Bengaluru");
    expect(l.remote).toBe("onsite");
  });
  it("normalizes Bangalore and Gurgaon aliases", () => {
    expect(parseLocation("Bangalore").cities).toContain("Bengaluru");
    expect(parseLocation("Gurgaon, Haryana").cities).toContain("Delhi NCR");
  });
  it("treats plain Remote as global remote", () => {
    const l = parseLocation("Remote");
    expect(l.remote).toBe("remote");
    expect(l.remoteRestricted).toBe(false);
  });
  it("flags region-limited remote roles", () => {
    expect(parseLocation("Remote - US").remoteRestricted).toBe(true);
    expect(parseLocation("Remote, Europe").remoteRestricted).toBe(true);
    expect(parseLocation("San Francisco, CA; Remote").remoteRestricted).toBe(true);
  });
  it("remote including India is not restricted", () => {
    const l = parseLocation("Remote - India");
    expect(l.remote).toBe("remote");
    expect(l.remoteRestricted).toBe(false);
    expect(l.countries).toContain("IN");
  });
  it("detects hybrid and uses the source remote hint", () => {
    expect(parseLocation("Pune (Hybrid)").remote).toBe("hybrid");
    expect(parseLocation("Berlin, Germany", [], true).remote).toBe("remote");
  });
  it("detects US from state codes", () => {
    expect(parseLocation("Austin, TX").countries).toContain("US");
  });
  it("recognises non-US countries and major cities as restricting remote", () => {
    expect(parseLocation("Seoul, South Korea", [], true).remoteRestricted).toBe(true);
    expect(parseLocation("London", [], true).countries).toContain("GB");
    expect(parseLocation("Maryland Remote").remoteRestricted).toBe(true);
    expect(parseLocation("Ontario - Remote").remoteRestricted).toBe(true);
  });
  it("handles empty locations", () => {
    expect(parseLocation("").remote).toBe("unknown");
  });
});
