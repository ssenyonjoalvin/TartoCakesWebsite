"use client";

import Link from "next/link";
import { differenceLabel } from "@/components/admin/accounting/DayFigures";
import { cardClass, secondaryButton } from "@/components/admin/accounting/fields";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import TablePagination from "@/components/admin/TablePagination";
import { formatPrice } from "@/data/cakes";
import type { HistoryRow } from "@/lib/accounting-view";
import type { PageInfo } from "@/lib/admin-table-query";

const HEADINGS = ["Day", "Opening", "Sales", "Expenses", "Not held", "Cash at hand", "Counted", "Difference"];

export default function DayHistory({ days, pagination }: { days: HistoryRow[]; pagination: PageInfo }) {
  return (
    <div>
      <AdminPageHeader
        title="Past Days"
        description="Every trading day. Closed days keep the figures they were closed with."
        actions={<a href="/admin/accounting/history/export" download className={secondaryButton}>Export</a>}
      />
      <div className={`${cardClass} mt-6 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#F0F0F0] text-xs font-semibold uppercase tracking-wide text-[#777]">
                {HEADINGS.map((heading, index) => (
                  <th key={heading} className={`px-4 py-3.5 ${index > 0 ? "text-right" : ""}`}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.length === 0 ? (
                <tr><td colSpan={HEADINGS.length} className="px-5 py-12 text-center text-[#777]">No days yet.</td></tr>
              ) : days.map((day) => {
                const difference = day.closed ? day.closed.countedCash - day.closed.expectedCash : 0;
                return (
                  <tr key={day.id} className={`whitespace-nowrap border-b border-[#F5F5F5] tabular-nums text-[#555] last:border-0 ${difference ? "bg-tarto-red/5" : ""}`}>
                    <td className="px-4 py-4">
                      <Link href={`/admin/accounting/history/${day.id}`} className="font-semibold text-[#2563EB] hover:underline">{day.dateLabel}</Link>
                    </td>
                    <td className="px-4 py-4 text-right">{formatPrice(day.openingCash)}</td>
                    {day.closed ? (
                      <>
                        {[day.closed.sales, day.closed.cashierExpenses, day.closed.salesNotHeld, day.closed.expectedCash, day.closed.countedCash].map((amount, index) => (
                          <td key={index} className="px-4 py-4 text-right">{formatPrice(amount)}</td>
                        ))}
                        <td className={`px-4 py-4 text-right font-semibold ${difference ? "text-tarto-red" : "text-[#2F6B45]"}`}>
                          {difference ? differenceLabel(difference) : "None"}
                        </td>
                      </>
                    ) : <td colSpan={6} className="px-4 py-4 text-right">Still open</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <TablePagination {...pagination} hrefForPage={(page) => `/admin/accounting/history?page=${page}`} label="days" />
      </div>
    </div>
  );
}
