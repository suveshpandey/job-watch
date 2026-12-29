import { ArrowUpRight } from "lucide-react";
import { resources } from "@jobwatch/companies";

export const metadata = { title: "Resources · JobWatch" };

const GROUPS = [["aggregator", "Job boards & aggregators"], ["startup", "Startup job boards"], ["regional", "Regional"]] as const;

export default function ResourcesPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Resources</h1>
      <p className="mb-6 text-sm text-muted">Job boards and aggregators. These are link-outs only; they are never scraped.</p>
      {GROUPS.map(([g, title]) => {
        const items = resources.filter((r) => r.group === g);
        if (!items.length) return null;
        return (
          <section key={g} className="mb-8">
            <h2 className="mb-3 text-lg font-semibold">{title}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="card block p-4 transition-colors hover:border-fg/30">
                    <span className="flex items-center justify-between font-medium">{r.name} <ArrowUpRight size={16} className="text-muted" aria-hidden /></span>
                    <span className="mt-1 block truncate text-xs text-muted">{r.url}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
