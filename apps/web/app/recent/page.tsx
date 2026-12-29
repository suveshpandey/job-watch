import { RecentJobs } from "@/components/RecentJobs";

export const metadata = { title: "Recent · JobWatch" };

export default function RecentPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Recently posted</h1>
      <p className="mb-5 text-sm text-muted">Fresh openings, newest first and grouped by day, so you can see what went up today.</p>
      <RecentJobs />
    </>
  );
}
