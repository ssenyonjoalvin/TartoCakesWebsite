"use client";

import { useState } from "react";
import { voidEntryAction } from "@/app/admin/(dashboard)/accounting/actions";
import { cardClass, inputClass, labelClass, MoneyForm } from "@/components/admin/accounting/fields";
import AdminDialog from "@/components/admin/AdminDialog";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";
import TablePagination from "@/components/admin/TablePagination";
import { useTablePagination } from "@/components/admin/useTablePagination";
import { formatPrice } from "@/data/cakes";
import type { EntryRow } from "@/lib/accounting-view";

const ENTRIES_PER_PAGE = 6;

export default function EntryList({ entries, canVoid }: { entries: EntryRow[]; canVoid: boolean }) {
  const [voiding, setVoiding] = useState<EntryRow | null>(null);
  const { query } = useAdminSearch();
  const visible = entries.filter((entry) =>
    matchesSearch(query, entry.title, entry.description, entry.method, entry.recordedBy)
  );
  // A new entry goes to the top, so return to page 1 to show that it was saved.
  const pagination = useTablePagination(
    visible,
    `${query}:${entries[0]?.id ?? ""}`,
    ENTRIES_PER_PAGE
  );
  const close = () => setVoiding(null);

  return (
    <section aria-label="Entries" className={`${cardClass} overflow-hidden`}>
      <h2 className="border-b border-[#F0F0F0] px-5 py-4 font-bold text-[#2B2B2B]">Sales and expenses</h2>
      {visible.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-[#777]">
          {query.trim() ? "No entries match this search." : "Nothing has been recorded yet."}
        </p>
      ) : (
        <ul>
          {pagination.items.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b border-[#F5F5F5] px-5 py-3.5 text-sm last:border-0">
              <div className={`min-w-0 flex-1 ${entry.voided ? "text-[#777]" : ""}`}>
                <p className={`font-semibold ${entry.voided ? "line-through" : "text-[#2B2B2B]"}`}>
                  {entry.kind === "expense" ? entry.description : entry.title}
                </p>
                {entry.kind === "payment" && entry.description ? <p className="text-[#555]">{entry.description}</p> : null}
                <p className="text-xs text-[#777]">
                  {entry.kind === "expense" ? "Expense · " : ""}{entry.method} · {entry.time} · {entry.recordedBy}
                </p>
                {entry.voided ? (
                  <p className="mt-1 text-xs font-semibold text-tarto-red">
                    Cancelled by {entry.voided.by}: {entry.voided.reason}
                  </p>
                ) : null}
              </div>
              <div className="text-right">
                <p className={`whitespace-nowrap font-bold tabular-nums ${
                  entry.voided ? "text-[#777] line-through" : entry.kind === "expense" ? "text-tarto-red" : "text-[#2F6B45]"
                }`}>
                  {entry.kind === "expense" ? "−" : "+"} {formatPrice(entry.amount)}
                </p>
                {canVoid && !entry.voided ? (
                  <button
                    type="button"
                    onClick={() => setVoiding(entry)}
                    aria-label={`Cancel ${entry.kind === "expense" ? entry.description : entry.title}, ${formatPrice(entry.amount)}`}
                    className="mt-1 py-1 text-xs font-semibold text-[#777] hover:text-tarto-red hover:underline"
                  >
                    Cancel entry
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <TablePagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        from={pagination.from}
        to={pagination.to}
        onPageChange={pagination.setPage}
        label="entries"
      />

      <AdminDialog
        open={voiding !== null}
        title="Cancel entry"
        description="The entry stays on the list with your reason, but no longer counts. If it was a new walk-in's only payment, their order is cancelled too."
        onClose={close}
      >
        {voiding ? (
          <MoneyForm action={voidEntryAction} submitLabel="Cancel this entry" onDone={close}>
            <input type="hidden" name="id" value={voiding.id} />
            <input type="hidden" name="kind" value={voiding.kind} />
            <div>
              <label htmlFor="reason" className={labelClass}>What was wrong?</label>
              <input id="reason" name="reason" required maxLength={255} placeholder="e.g. Wrong amount" className={inputClass} />
            </div>
          </MoneyForm>
        ) : null}
      </AdminDialog>
    </section>
  );
}
