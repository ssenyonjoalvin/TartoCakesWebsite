"use client";

import Link from "next/link";
import { useState } from "react";
import { cardClass } from "@/components/admin/accounting/fields";
import SaleForm from "@/components/admin/accounting/SaleForm";
import AdminDialog from "@/components/admin/AdminDialog";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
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

      <div aria-busy={pending} className={`${cardClass} mt-3 overflow-hidden ${pending ? "opacity-60" : ""}`}>
        {debtors.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-[#777]">
            {search ? "No debtors match this search." : "Nobody owes you money."}
          </p>
        ) : (
          <ul>
            {debtors.map((debtor) => (
              <li key={debtor.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[#F5F5F5] px-5 py-4 text-sm last:border-0">
                <div className="min-w-0">
                  <p className="font-semibold text-[#2B2B2B]">{debtor.name}</p>
                  <a href={`tel:${debtor.phone}`} className="text-[#2563EB] hover:underline">{debtor.phone}</a>
                  <p className="text-xs text-[#777]">{debtor.cake} · {debtor.code} · since {debtor.sinceLabel}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <div className="tabular-nums sm:text-right">
                    <p className="font-bold text-tarto-red">Owes {formatPrice(debtor.agreedPrice - debtor.paid)}</p>
                    <p className="text-xs text-[#777]">Paid {formatPrice(debtor.paid)} of {formatPrice(debtor.agreedPrice)}</p>
                  </div>
                  {openDay ? (
                    <button type="button" onClick={() => setPaying(debtor)} aria-label={`Record payment from ${debtor.name}`} className="rounded-xl border border-[#E0E0E0] bg-white px-3.5 py-2 text-sm font-semibold text-[#333] transition hover:bg-[#F7F7F7]">
                      Record payment
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        <TablePagination {...pagination} onPageChange={setPage} label="debtors" />
      </div>

      <AdminDialog open={paying !== null} title="Record payment" description={`This is added to the sales of ${openDay ?? "the open day"}.`} onClose={close}>
        {paying ? <SaleForm methods={methods} debtor={paying} onDone={close} /> : null}
      </AdminDialog>
    </div>
  );
}
