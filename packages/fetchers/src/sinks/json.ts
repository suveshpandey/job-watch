import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CompaniesSnapshot, HealthReport, JobsSnapshot, jobSlug,
  type Company, type Job, type JobDescription,
} from "@jobwatch/core";
import type { SnapshotSink } from "@jobwatch/core";

async function atomicWrite(file: string, data: string) {
  const tmp = `${file}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

export type PrevSnapshot = { jobs: Job[]; health: HealthReport["companies"] };

/** Writes data/jobs.json, companies.json, health.json and data/descriptions/{slug}.json (PRD 6.4). */
export class JsonFileSink implements SnapshotSink {
  constructor(private dir: string) {}

  async readPrev(): Promise<PrevSnapshot> {
    const read = async <T>(f: string, parse: (x: unknown) => T): Promise<T | null> => {
      try { return parse(JSON.parse(await readFile(path.join(this.dir, f), "utf8"))); } catch { return null; }
    };
    const jobs = await read("jobs.json", (x) => JobsSnapshot.parse(x));
    const health = await read("health.json", (x) => HealthReport.parse(x));
    return { jobs: jobs?.jobs ?? [], health: health?.companies ?? [] };
  }

  async write(s: { jobs: Job[]; companies: Company[]; health: HealthReport; descriptions: JobDescription[]; keepDescriptionIds?: Set<string> }) {
    await mkdir(path.join(this.dir, "descriptions"), { recursive: true });
    const generatedAt = s.health.generatedAt;
    const wanted = new Set<string>();
    for (const d of s.descriptions) {
      const slug = jobSlug(d.id);
      wanted.add(`${slug}.json`);
      await atomicWrite(path.join(this.dir, "descriptions", `${slug}.json`), JSON.stringify(d));
    }
    // keep description files of jobs we still track (e.g. companies not refreshed this run); prune the rest
    for (const id of s.keepDescriptionIds ?? []) wanted.add(`${jobSlug(id)}.json`);
    for (const f of await readdir(path.join(this.dir, "descriptions"))) {
      if (f.endsWith(".json") && !wanted.has(f)) await rm(path.join(this.dir, "descriptions", f));
    }
    await atomicWrite(path.join(this.dir, "jobs.json"), JSON.stringify(JobsSnapshot.parse({ generatedAt, jobs: s.jobs })));
    await atomicWrite(path.join(this.dir, "companies.json"), JSON.stringify(CompaniesSnapshot.parse({ generatedAt, companies: s.companies })));
    await atomicWrite(path.join(this.dir, "health.json"), JSON.stringify(HealthReport.parse(s.health)));
  }
}
