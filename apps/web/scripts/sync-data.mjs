// Copies the repo-root data/ snapshot into public/data so the static site can fetch it.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, "../../../data");
const dest = path.resolve(here, "../public/data");

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
if (existsSync(path.join(src, "jobs.json"))) {
  cpSync(src, dest, { recursive: true, filter: (p) => !p.endsWith(".gitkeep") });
  console.log("synced data/ -> public/data");
} else {
  // No snapshot yet: write empty ones so the UI renders an empty state instead of failing.
  const now = new Date().toISOString();
  writeFileSync(path.join(dest, "jobs.json"), JSON.stringify({ generatedAt: now, jobs: [] }));
  writeFileSync(path.join(dest, "companies.json"), JSON.stringify({ generatedAt: now, companies: [] }));
  writeFileSync(path.join(dest, "health.json"), JSON.stringify({ generatedAt: now, runDurationMs: 0, companies: [], summary: { ok: 0, empty: 0, error: 0, blocked: 0, linkOnly: 0 } }));
  console.log("no snapshot found: wrote empty placeholders (run `pnpm fetch:jobs`)");
}
