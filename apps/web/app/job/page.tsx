import { Suspense } from "react";
import { JobDetail } from "@/components/JobDetail";
import { Loading } from "@/components/ui";

export const metadata = { title: "Job · JobWatch" };

export default function JobPage() {
  return <Suspense fallback={<Loading />}><JobDetail /></Suspense>;
}
