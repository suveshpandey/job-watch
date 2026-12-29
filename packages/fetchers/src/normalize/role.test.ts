import { describe, expect, it } from "vitest";
import { classifyRole, detectSeniority } from "./role";

const INCLUDE: [string, string][] = [
  ["Software Engineer", "software-engineer"],
  ["Senior Software Engineer, Backend", "backend"],
  ["Backend Engineer", "backend"],
  ["Frontend Engineer", "frontend"],
  ["Front-End Developer", "frontend"],
  ["Full Stack Engineer", "fullstack"],
  ["Full-Stack Software Engineer", "fullstack"],
  ["AI Engineer", "ai-engineer"],
  ["Applied AI Engineer", "applied-ai"],
  ["Forward Deployed Engineer", "applied-ai"],
  ["Machine Learning Engineer", "ml-engineer"],
  ["Software Development Engineer II", "software-engineer"],
  ["Member of Technical Staff", "software-engineer"],
  ["Android Engineer", "mobile"],
  ["Site Reliability Engineer", "devops-sre"],
  ["Software Engineer, Sales Tools", "software-engineer"],
  ["Data Engineer", "data-engineer"],
  ["Software Engineering Intern", "software-engineer"],
  ["Security Engineer", "security"],
  ["SDET", "qa"],
  ["Engineering Manager, Platform", "platform-infra"],
];
const EXCLUDE = [
  "Account Executive", "Senior Recruiter", "Product Manager", "Sales Engineer", "Solutions Engineer",
  "Customer Success Manager", "Mechanical Engineer", "Avionics Engineer", "Manufacturing Engineer", "Propulsion Engineer",
  "Electrical Engineer, Power Systems", "Marketing Manager", "Product Designer", "Financial Analyst", "Office Manager",
  "Technical Program Manager", "Field Service Engineer", "Fluid Systems Engineer, Starlink Infrastructure", "Full Stack Analyst, Marketing",
  "Project Engineer, Structural", "Reliability Engineer, Satellite Systems", "Head of Majors, Developer GTM", "Senior Category Manager, IT Software & Hardware",
  "Developer Advocate", "AI Support Engineer - Toronto", "Senior Customer Engineer, Start Up AI", "Director of Engineering", "Operations Engineer II, Starlink Regulatory",
];

describe("classifyRole", () => {
  it.each(INCLUDE)("includes %s as %s", (title, family) => {
    const r = classifyRole(title);
    expect(r.include).toBe(true);
    expect(r.family).toBe(family);
  });
  it.each(EXCLUDE)("excludes %s", (title) => expect(classifyRole(title).include).toBe(false));
  it("uses department as a weak hint for bare 'Engineer' titles", () => {
    expect(classifyRole("Engineer", "Software Infrastructure").include).toBe(true);
    expect(classifyRole("Engineer", "Manufacturing").include).toBe(false);
  });
});

describe("detectSeniority", () => {
  it.each([
    ["Software Engineering Intern", "intern"], ["New Grad Software Engineer", "entry"], ["Software Engineer I", "entry"],
    ["Senior Software Engineer", "senior"], ["Staff Software Engineer", "staff-plus"], ["Principal Engineer", "staff-plus"],
    ["Engineering Manager", "manager"], ["Software Engineer II", "mid"], ["Software Engineer", "unknown"],
  ])("%s -> %s", (t, s) => expect(detectSeniority(t)).toBe(s));
});
