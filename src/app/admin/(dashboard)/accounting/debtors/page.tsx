import type { Metadata } from "next";
import DebtorList from "@/components/admin/accounting/DebtorList";
import { getDebtors, getLedger } from "@/lib/accounting-view";
import { pageParam, searchParam, type SearchParams } from "@/lib/admin-table-query";
import { requireAdminSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Debtors" };

type Props = { searchParams: Promise<SearchParams> };

export default async function DebtorsPage({ searchParams }: Props) {
  await requireAdminSession("accounting.record");

  const params = await searchParams;
  const search = searchParam(params);
  const [{ debtors, totals, pagination }, { day, methods }] = await Promise.all([
    getDebtors(search, pageParam(params) ?? 1),
    getLedger(),
  ]);

  return (
    <DebtorList
      debtors={debtors}
      totals={totals}
      pagination={pagination}
      search={search}
      methods={methods}
      openDay={day && !day.closing ? day.dateLabel : null}
    />
  );
}
