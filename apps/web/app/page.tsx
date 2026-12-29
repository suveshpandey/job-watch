import { Suspense } from "react";
import { JobsExplorer } from "@/components/JobsExplorer";
import { Loading } from "@/components/ui";

export default function Home() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Software engineering jobs</h1>
      <Suspense fallback={<Loading />}><JobsExplorer /></Suspense>
    </>
  );
}
