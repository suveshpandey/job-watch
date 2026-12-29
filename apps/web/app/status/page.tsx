import { StatusTable } from "@/components/StatusTable";

export const metadata = { title: "Status · JobWatch" };

export default function StatusPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Fetch status</h1>
      <p className="mb-4 text-sm text-muted">Health of each company&apos;s job source from the last daily run. Failing sources keep their previous jobs.</p>
      <StatusTable />
    </>
  );
}
