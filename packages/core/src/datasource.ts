import type { Company, HealthReport, Job, JobDescription } from "./schemas";

/**
 * The UI reads data ONLY through this interface (PRD 8.6).
 * Phase 1: a static JSON implementation. Later: an HTTP/API implementation.
 */
export interface DataSource {
  getJobs(): Promise<Job[]>;
  getCompanies(): Promise<Company[]>;
  getHealth(): Promise<HealthReport>;
  getJobDescription(jobId: string): Promise<JobDescription | null>;
}

/** Runner writes snapshots through this interface (PRD 7.5). Phase 1: JSON files. */
export interface SnapshotSink {
  write(snapshot: {
    jobs: Job[];
    companies: Company[];
    health: HealthReport;
    descriptions: JobDescription[];
    keepDescriptionIds?: Set<string>;
  }): Promise<void>;
}
