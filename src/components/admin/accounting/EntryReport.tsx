"use client";

import Link from "next/link";
import { secondaryButton } from "@/components/admin/accounting/fields";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminTable, { Amount, recordLink, StatusBadge, subText } from "@/components/admin/table/AdminTable";
import FilterTabs from "@/components/admin/table/FilterTabs";
import TablePagination from "@/components/admin/TablePagination";
import { tableQuery, useServerTable } from "@/components/admin/useServerTable";
import { formatPrice } from "@/data/cakes";
import type { ReportFilters, ReportKind, ReportRow } from "@/lib/accounting-report";
import type { PageInfo } from "@/lib/admin-table-query";
import { REPORT_PERIODS } from "@/lib/report-range";

const controlClass =
  "rounded-lg border border-[#DCDCE0] bg-white px-3 py-2 text-base text-[#333] outline-none focus:border-tarto-red/40 sm:text-sm";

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

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Period"
          items={REPORT_PERIODS}
          active={period}
          onChange={(id) =>
            // Choosing dates starts from the days already on screen.
            change({
              period: id === "month" ? "" : id,
              from: id === "custom" ? from : "",
              to: id === "custom" ? to : "",
            })
          }
        />
          {period === "custom" ? (
            ([["from", "From", from], ["to", "To", to]] as const).map(([name, label, value]) => (
              <div key={name} className="flex items-center gap-2">
                <label htmlFor={name} className="text-sm font-semibold text-[#444]">{label}</label>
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
                  className={controlClass}
                />
              </div>
            ))
          ) : null}
        <div>
          <label htmlFor="method" className="sr-only">{text.method}</label>
          <select id="method" value={methodId} onChange={(event) => change({ method: event.target.value })} className={controlClass}>
            <option value="">Every method</option>
            {methods.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}
          </select>
        </div>
      </div>

      <p role="status" className="mt-5 text-sm text-[#555]">
        <strong className="text-lg text-[#2B2B2B]">{formatPrice(total)}</strong>{" "}
        from {counted} {counted === 1 ? text.one : text.many}
        {pagination.total > counted ? `, not counting ${pagination.total - counted} cancelled` : ""}
      </p>

      <AdminTable
        busy={pending}
        className="mt-3"
        headings={["Amount", text.party, ...(kind === "sales" ? ["Details"] : []), text.method, "Day", "Recorded"]}
        empty={rows.length === 0 ? `No ${text.many} match these filters.` : null}
        footer={<TablePagination {...pagination} onPageChange={setPage} label={text.many} />}
      >
        {rows.map((row) => (
          <tr key={row.id} className="align-top">
            <td><Amount value={row.amount} className={row.voided ? "text-[#6B6B6B] line-through" : undefined} /></td>
            <td className="min-w-40">
              <span className={`mr-2 font-semibold ${row.voided ? "text-[#6B6B6B] line-through" : "text-[#2B2B2B]"}`}>{row.title}</span>
              {row.voided ? <StatusBadge tone="bad">Cancelled</StatusBadge> : null}
              {row.orderCode ? <p className={subText}>{row.orderCode}</p> : null}
              {row.voided ? <p className="text-xs text-[#A32222]">By {row.voided.by}: {row.voided.reason}</p> : null}
            </td>
            {kind === "sales" ? <td className="min-w-36">{row.details || "—"}</td> : null}
            <td className="whitespace-nowrap">{row.method}</td>
            <td className="whitespace-nowrap">
              <Link href={`/admin/accounting/history/${row.dayId}`} className={recordLink}>{row.dateLabel}</Link>
            </td>
            <td className="whitespace-nowrap">
              {row.time}
              <p className={subText}>{row.recordedBy}</p>
            </td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
