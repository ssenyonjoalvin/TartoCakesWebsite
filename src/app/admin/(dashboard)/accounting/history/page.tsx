import type { Metadata } from "next";
import DayHistory from "@/components/admin/accounting/DayHistory";
import { getHistory } from "@/lib/accounting-view";
import { pageParam, type SearchParams } from "@/lib/admin-table-query";
import { requireAdminSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Past Days" };

type Props = { searchParams: Promise<SearchParams> };

export default async function AccountingHistoryPage({ searchParams }: Props) {
  await requireAdminSession("accounting.reports");

  const { days, pagination } = await getHistory(
    pageParam(await searchParams) ?? 1
  );
  return <DayHistory days={days} pagination={pagination} />;
}
