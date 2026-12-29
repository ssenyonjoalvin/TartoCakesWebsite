import type { Metadata } from "next";
import EntryReport from "@/components/admin/accounting/EntryReport";
import { getReport } from "@/lib/accounting-report";
import type { SearchParams } from "@/lib/admin-table-query";
import { requireAdminSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Expenses" };

type Props = { searchParams: Promise<SearchParams> };

export default async function ExpensesPage({ searchParams }: Props) {
  await requireAdminSession("accounting.reports");

  const report = await getReport("expenses", await searchParams);
  return <EntryReport kind="expenses" {...report} />;
}
