"use client";

import Link from "next/link";
import { cardClass, inputClass, labelClass, secondaryButton } from "@/components/admin/accounting/fields";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import TablePagination from "@/components/admin/TablePagination";
import { tableQuery, useServerTable } from "@/components/admin/useServerTable";
import { formatPrice } from "@/data/cakes";
import type { ReportFilters, ReportKind, ReportRow } from "@/lib/accounting-report";
import type { PageInfo } from "@/lib/admin-table-query";
import { REPORT_PERIODS } from "@/lib/report-range";

type Props = {
  kind: ReportKind;
  rows: ReportRow[];
  filters: ReportFilters;
  methods: { id: string; name: string }[];
  pagination: PageInfo;
  total: number;
  counted: number;
};

const TEXT = {
  sales: {
    title: "Sales",
    description: "Money received from customers, on the day it was paid. Record new sales on Daily Cash.",
    party: "Customer",
    method: "Paid by",
    one: "sale",
    many: "sales",
  },
  expenses: {
    title: "Expenses",
    description: "Money spent by the business. Record new expenses on Daily Cash.",
    party: "Spent on",
    method: "Paid from",
    one: "expense",
    many: "expenses",
  },
};

export default function EntryReport({ kind, rows, filters, methods, pagination, total, counted }: Props) {
  const text = TEXT[kind];
  const { period, from, to, methodId, search } = filters;
  // The address keeps only what was chosen. "This month" is the default.
  const extra = {
    period: period === "month" ? "" : period,
    from: period === "custom" ? from : "",
    to: period === "custom" ? to : "",
    method: methodId,
  };
  const { pending, setPage, setExtra: change } = useServerTable("all", search, extra);

  return (
    <div>
      <AdminPageHeader
        title={text.title}
        description={text.description}
        actions={
          <a href={`/admin/accounting/${kind}/export${tableQuery({ filter: "all", search, extra })}`} download className={secondaryButton}>
            Export
          </a>
        }
      />

      <div className={`${cardClass} mt-6 p-5`}>
        <div role="group" aria-label="Period" className="flex flex-wrap gap-2">
          {REPORT_PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={period === item.id}
              onClick={() =>
                // Choosing dates starts from the days already on screen.
                change({
                  period: item.id === "month" ? "" : item.id,
                  from: item.id === "custom" ? from : "",
                  to: item.id === "custom" ? to : "",
                })
              }
              className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                period === item.id ? "bg-tarto-red text-white" : "border border-[#E0E0E0] bg-white text-[#555] hover:bg-[#F7F7F7]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {period === "custom" ? (
            ([["from", "From", from], ["to", "To", to]] as const).map(([name, label, value]) => (
              <div key={name}>
                <label htmlFor={name} className={labelClass}>{label}</label>
                <input
                  // Remounts when the address changes, so Back shows the right date.
                  key={value}
                  id={name}
                  type="date"
                  defaultValue={value}
                  // Applied on leaving the field: a half-typed year is a valid date.
                  onBlur={(event) => {
                    if (event.target.value !== value) change({ [name]: event.target.value });
                  }}
                  onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
                  className={inputClass}
                />
              </div>
            ))
          ) : null}
          <div>
            <label htmlFor="method" className={labelClass}>{text.method}</label>
            <select id="method" value={methodId} onChange={(event) => change({ method: event.target.value })} className={inputClass}>
              <option value="">Every method</option>
              {methods.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      <p role="status" className="mt-5 text-sm text-[#555]">
        <strong className="text-lg text-[#2B2B2B]">{formatPrice(total)}</strong>{" "}
        from {counted} {counted === 1 ? text.one : text.many}
        {pagination.total > counted ? `, not counting ${pagination.total - counted} cancelled` : ""}
      </p>

      <div aria-busy={pending} className={`${cardClass} mt-3 overflow-hidden transition-opacity ${pending ? "opacity-60" : ""}`}>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#F0F0F0] text-xs font-semibold uppercase tracking-wide text-[#777]">
                <th className="px-5 py-3.5">Day</th>
                <th className="px-5 py-3.5">{text.party}</th>
                <th className="px-5 py-3.5">{text.method}</th>
                <th className="px-5 py-3.5">Recorded by</th>
                <th className="px-5 py-3.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="text-[#555]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-[#777]">
                    No {text.many} match these filters.
                  </td>
                </tr>
              ) : rows.map((row) => (
                <tr key={row.id} className="border-b border-[#F5F5F5] align-top last:border-0">
                  <td className="whitespace-nowrap px-5 py-4">
                    <Link href={`/admin/accounting/history/${row.dayId}`} className="font-semibold text-[#2563EB] hover:underline">{row.dateLabel}</Link>
                  </td>
                  <td className="min-w-44 px-5 py-4">
                    <p className={`font-semibold ${row.voided ? "text-[#777] line-through" : "text-[#2B2B2B]"}`}>{row.title}</p>
                    {row.details || row.orderCode ? (
                      <p className="text-xs text-[#777]">{[row.details, row.orderCode].filter(Boolean).join(" · ")}</p>
                    ) : null}
                    {row.voided ? <p className="mt-1 text-xs font-semibold text-tarto-red">Cancelled by {row.voided.by}: {row.voided.reason}</p> : null}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">{row.method}</td>
                  <td className="whitespace-nowrap px-5 py-4">
                    {row.recordedBy}
                    <span className="block text-xs text-[#777]">{row.time}</span>
                  </td>
                  <td className={`whitespace-nowrap px-5 py-4 text-right font-bold tabular-nums ${row.voided ? "text-[#777] line-through" : "text-[#2B2B2B]"}`}>
                    {formatPrice(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination {...pagination} onPageChange={setPage} label={text.many} />
      </div>
    </div>
  );
}
