"use client";

import Link from "next/link";
import { useState } from "react";
import SaleForm from "@/components/admin/accounting/SaleForm";
import AdminDialog from "@/components/admin/AdminDialog";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminTable, { Amount, subText, wideOnly } from "@/components/admin/table/AdminTable";
import TablePagination from "@/components/admin/TablePagination";
import { useServerTable } from "@/components/admin/useServerTable";
import { formatPrice } from "@/data/cakes";
import type { Debtor, DebtTotals } from "@/lib/accounting-view";
import type { PageInfo } from "@/lib/admin-table-query";

type Props = {
  debtors: Debtor[];
  totals: DebtTotals;
  pagination: PageInfo;
  search: string;
  methods: { id: string; name: string }[];
  /** The day a payment would be added to, or null when none is open. */
  openDay: string | null;
};

export default function DebtorList({ debtors, totals, pagination, search, methods, openDay }: Props) {
  const { pending, setPage } = useServerTable("all", search);
  const [paying, setPaying] = useState<Debtor | null>(null);
  const close = () => setPaying(null);

  return (
    <div>
      <AdminPageHeader
        title="Debtors"
        description="Customers who still owe money, oldest first. What they pay counts as a sale on the day they pay it."
      />
      {!openDay ? (
        <p className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No day is open, so payments cannot be recorded yet.{" "}
          <Link href="/admin/accounting" className="font-semibold underline">Go to Daily Cash</Link>
        </p>
      ) : null}
      <p className="mt-5 text-sm text-[#555]">
        {search ? "Owed by these customers" : "Total owed"}:{" "}
        <strong className="text-lg text-[#2B2B2B]">{formatPrice(totals.owed)}</strong>
      </p>

      <AdminTable
        busy={pending}
        className="mt-3"
        headings={[
          "Owes",
          "Customer",
          { label: "Phone", className: wideOnly },
          { label: "Cake", className: wideOnly },
          { label: "Paid so far", className: wideOnly },
          { label: "Since", className: wideOnly },
          ...(openDay ? [{ label: "Actions", hidden: true }] : []),
        ]}
        empty={debtors.length > 0 ? null : search ? "No debtors match this search." : "Nobody owes you money."}
        footer={<TablePagination {...pagination} onPageChange={setPage} label="debtors" />}
      >
        {debtors.map((debtor) => (
          <tr key={debtor.id}>
            <td><Amount value={debtor.agreedPrice - debtor.paid} className="text-tarto-red" /></td>
            <td className="min-w-28">
              <p className="font-semibold text-[#2B2B2B]">{debtor.name}</p>
              <p className={subText}>{debtor.code}</p>
              <div className="sm:hidden">
                <a href={`tel:${debtor.phone}`} className="text-[#2563EB] hover:underline">{debtor.phone}</a>
                <p className={subText}>{debtor.cake} · since {debtor.sinceLabel}</p>
              </div>
            </td>
            <td className={`whitespace-nowrap ${wideOnly}`}>
              <a href={`tel:${debtor.phone}`} className="text-[#2563EB] hover:underline">{debtor.phone}</a>
            </td>
            <td className={wideOnly}>{debtor.cake}</td>
            <td className={`whitespace-nowrap ${wideOnly}`}>
              <Amount value={debtor.paid} />
              <p className={subText}>of {formatPrice(debtor.agreedPrice)}</p>
            </td>
            <td className={`whitespace-nowrap ${wideOnly}`}>{debtor.sinceLabel}</td>
            {openDay ? (
              <td className="text-right">
                <button type="button" onClick={() => setPaying(debtor)} aria-label={`Record payment from ${debtor.name}`} className="rounded-lg border border-[#DCDCE0] bg-white px-3 py-1.5 text-xs font-semibold text-[#333] transition hover:bg-[#F7F7F7] sm:whitespace-nowrap">
                  Record payment
                </button>
              </td>
            ) : null}
          </tr>
        ))}
      </AdminTable>

      <AdminDialog open={paying !== null} title="Record payment" description={`This is added to the sales of ${openDay ?? "the open day"}.`} onClose={close}>
        {paying ? <SaleForm methods={methods} debtor={paying} onDone={close} /> : null}
      </AdminDialog>
    </div>
  );
}
