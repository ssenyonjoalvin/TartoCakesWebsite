"use client";

import { useState } from "react";
import { voidEntryAction } from "@/app/admin/(dashboard)/accounting/actions";
import { inputClass, labelClass, MoneyForm } from "@/components/admin/accounting/fields";
import AdminDialog from "@/components/admin/AdminDialog";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";
import AdminTable, { Amount, StatusBadge, subText, wideOnly } from "@/components/admin/table/AdminTable";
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
    <section aria-label="Entries">
      <h2 className="font-bold text-[#2B2B2B]">Sales and expenses</h2>
      <AdminTable
        className="mt-3"
        headings={[
          "Amount",
          "Entry",
          { label: "Method", className: wideOnly },
          { label: "Recorded", className: wideOnly },
          ...(canVoid ? [{ label: "Actions", hidden: true }] : []),
        ]}
        empty={visible.length > 0 ? null : query.trim() ? "No entries match this search." : "Nothing has been recorded yet."}
        footer={
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            label="entries"
          />
        }
      >
        {pagination.items.map((entry) => {
          const expense = entry.kind === "expense";
          const title = expense ? entry.description : entry.title;
          return (
            <tr key={entry.id} className="align-top">
              <td>
                <Amount
                  value={entry.amount}
                  sign={expense ? "−" : "+"}
                  className={entry.voided ? "text-[#6B6B6B] line-through" : expense ? "text-tarto-red" : "text-[#21683A]"}
                />
              </td>
              <td className="min-w-32">
                <span className={`mr-2 font-semibold ${entry.voided ? "text-[#6B6B6B] line-through" : "text-[#2B2B2B]"}`}>{title}</span>
                {entry.voided ? <StatusBadge tone="bad">Cancelled</StatusBadge> : expense ? <StatusBadge tone="muted">Expense</StatusBadge> : null}
                {!expense && entry.description ? <p>{entry.description}</p> : null}
                <p className={`sm:hidden ${subText}`}>{entry.method} · {entry.time} · {entry.recordedBy}</p>
                {entry.voided ? <p className="text-xs text-[#A32222]">By {entry.voided.by}: {entry.voided.reason}</p> : null}
              </td>
              <td className={wideOnly}>{entry.method}</td>
              <td className={`whitespace-nowrap ${wideOnly}`}>
                {entry.time}
                <p className={subText}>{entry.recordedBy}</p>
              </td>
              {canVoid ? (
                <td className="text-right">
                  {!entry.voided ? (
                    <button
                      type="button"
                      onClick={() => setVoiding(entry)}
                      aria-label={`Cancel ${title}, ${formatPrice(entry.amount)}`}
                      className="py-1 text-xs font-semibold text-[#6B6B6B] hover:text-tarto-red hover:underline"
                    >
                      Cancel
                    </button>
                  ) : null}
                </td>
              ) : null}
            </tr>
          );
        })}
      </AdminTable>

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
