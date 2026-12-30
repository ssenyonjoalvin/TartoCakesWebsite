"use client";

import Link from "next/link";
import { secondaryButton } from "@/components/admin/accounting/fields";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminTable, { Amount, recordLink, StatusBadge } from "@/components/admin/table/AdminTable";
import TablePagination from "@/components/admin/TablePagination";
import type { HistoryRow } from "@/lib/accounting-view";
import type { PageInfo } from "@/lib/admin-table-query";

const HEADINGS = ["Day", "Opening", "Sales", "Expenses", "Not held", "Cash at hand", "Counted", "Difference"];

export default function DayHistory({ days, pagination }: { days: HistoryRow[]; pagination: PageInfo }) {
  return (
    <div>
      <AdminPageHeader
        title="Past Days"
        description="Every trading day. Closed days keep the figures they were closed with. Amounts are in UGX."
        actions={<a href="/admin/accounting/history/export" download className={secondaryButton}>Export</a>}
      />
      <AdminTable
        className="mt-6"
        headings={HEADINGS}
        empty={days.length === 0 ? "No days yet." : null}
        footer={<TablePagination {...pagination} hrefForPage={(page) => `/admin/accounting/history?page=${page}`} label="days" />}
      >
        {days.map((day) => {
          const difference = day.closed ? day.closed.countedCash - day.closed.expectedCash : 0;
          return (
            <tr key={day.id} className="whitespace-nowrap">
              <td>
                <Link href={`/admin/accounting/history/${day.id}`} className={`mr-2.5 ${recordLink}`}>{day.dateLabel}</Link>
                {!day.closed ? <StatusBadge tone="wait">Open</StatusBadge> : null}
              </td>
              <td><Amount value={day.openingCash} currency={false} /></td>
              {day.closed ? (
                <>
                  {[day.closed.sales, day.closed.cashierExpenses, day.closed.salesNotHeld, day.closed.expectedCash, day.closed.countedCash].map((amount, index) => (
                    <td key={index}><Amount value={amount} currency={false} /></td>
                  ))}
                  <td>
                    <StatusBadge tone={difference ? "bad" : "good"}>{difference ? `${Math.abs(difference).toLocaleString("en-UG")} ${difference < 0 ? "short" : "over"}` : "None"}</StatusBadge>
                  </td>
                </>
              ) : <td colSpan={6}>Shown when the day is closed</td>}
            </tr>
          );
        })}
      </AdminTable>
    </div>
  );
}
