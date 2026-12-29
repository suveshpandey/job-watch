/** Job boards / aggregators: link-out only, never fetched (PRD 7.7). */
export type Resource = { name: string; url: string; group: "aggregator" | "startup" | "regional" };

export const resources: Resource[] = ([
  { name: "Y Combinator - Work at a Startup", url: "https://www.workatastartup.com/", group: "startup" },
  { name: "Wellfound (AngelList Talent)", url: "https://wellfound.com/jobs", group: "startup" },
  { name: "Hacker News - Who is Hiring", url: "https://news.ycombinator.com/jobs", group: "startup" },
  { name: "Otta / Welcome to the Jungle", url: "https://app.welcometothejungle.com/", group: "startup" },
  { name: "Built In", url: "https://builtin.com/jobs", group: "startup" },
  { name: "Remote OK", url: "https://remoteok.com/remote-dev-jobs", group: "startup" },
  { name: "We Work Remotely", url: "https://weworkremotely.com/", group: "startup" },
  { name: "Remotive", url: "https://remotive.com/remote-jobs/software-dev", group: "startup" },
  { name: "Product Hunt Jobs", url: "https://www.producthunt.com/jobs", group: "startup" },
  { name: "Startup.jobs", url: "https://startup.jobs/", group: "startup" },
  { name: "Y Combinator Companies Directory", url: "https://www.ycombinator.com/companies", group: "startup" },
  { name: "Sequoia Portfolio Jobs", url: "https://jobs.sequoiacap.com/", group: "startup" },
  { name: "a16z Portfolio Jobs", url: "https://jobs.a16z.com/", group: "startup" },
  { name: "Index Ventures Jobs", url: "https://www.indexventures.com/jobs/", group: "startup" },
  { name: "LinkedIn Jobs", url: "https://www.linkedin.com/jobs/", group: "aggregator" },
  { name: "Indeed", url: "https://www.indeed.com/", group: "aggregator" },
  { name: "Glassdoor", url: "https://www.glassdoor.com/Job/", group: "aggregator" },
  { name: "Naukri", url: "https://www.naukri.com/", group: "aggregator" },
  { name: "Instahyre", url: "https://www.instahyre.com/", group: "aggregator" },
  { name: "Cutshort", url: "https://cutshort.io/", group: "aggregator" },
  { name: "Hirist", url: "https://www.hirist.tech/", group: "aggregator" },
  { name: "Levels.fyi Jobs", url: "https://www.levels.fyi/jobs", group: "aggregator" },
  { name: "Blind", url: "https://www.teamblind.com/jobs", group: "aggregator" },
  { name: "Remote OK", url: "https://remoteok.com/remote-dev-jobs", group: "startup" },
] as Resource[]).filter((r, i, a) => a.findIndex((x) => x.url === r.url) === i);
