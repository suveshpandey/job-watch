import { notFound } from "next/navigation";
import { companies } from "@jobwatch/companies";
import { CompanyDetail } from "@/components/CompanyDetail";

export const dynamicParams = false;
export function generateStaticParams() { return companies.map((c) => ({ id: c.id })); }

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const company = companies.find((c) => c.id === id);
  if (!company) notFound();
  return <CompanyDetail company={company} />;
}
