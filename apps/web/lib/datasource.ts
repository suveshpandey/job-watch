import type { Company, DataSource, HealthReport, Job, JobDescription } from "@jobwatch/core";
import { jobSlug } from "@jobwatch/core";

/** Phase 1 DataSource: static JSON files copied to /data at build time (PRD 8.6). Swap for an API-backed one later. */
export class StaticJsonDataSource implements DataSource {
  private cache = new Map<string, Promise<unknown>>();
  private load<T>(file: string): Promise<T> {
    if (!this.cache.has(file)) {
      this.cache.set(file, fetch(`/data/${file}`, { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`Failed to load ${file} (${r.status})`);
        return r.json();
      }));
    }
    return this.cache.get(file) as Promise<T>;
  }
  async getJobs() { return (await this.load<{ jobs: Job[] }>("jobs.json")).jobs; }
  async getCompanies() { return (await this.load<{ companies: Company[] }>("companies.json")).companies; }
  async getHealth() { return this.load<HealthReport>("health.json"); }
  async getJobDescription(id: string): Promise<JobDescription | null> {
    try {
      const r = await fetch(`/data/descriptions/${jobSlug(id)}.json`);
      return r.ok ? ((await r.json()) as JobDescription) : null;
    } catch { return null; }
  }
}
export const dataSource: DataSource = new StaticJsonDataSource();
