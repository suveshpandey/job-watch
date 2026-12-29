import { CompaniesExplorer } from "@/components/CompaniesExplorer";

export const metadata = { title: "Companies · JobWatch" };

export default function CompaniesPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Companies</h1>
      <p className="mb-4 text-sm text-muted">Every company has a direct careers-page link, even when automatic job fetching isn&apos;t available.</p>
      <CompaniesExplorer />
    </>
  );
}
