"use client";

import { useState } from "react";
import { deletePaymentMethod, savePaymentMethod } from "@/app/admin/(dashboard)/settings/payment-methods/actions";
import { cardClass, inputClass, labelClass, MoneyForm, primaryButton } from "@/components/admin/accounting/fields";
import AdminDialog from "@/components/admin/AdminDialog";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";
import ConfirmDeleteForm from "@/components/admin/ConfirmDeleteForm";

export type PaymentMethodRow = {
  id: string;
  name: string;
  heldByCashier: boolean;
  active: boolean;
  /** It has payments or expenses, so it can be hidden but not deleted. */
  used: boolean;
};

export default function PaymentMethodManager({ methods }: { methods: PaymentMethodRow[] }) {
  const [editing, setEditing] = useState<PaymentMethodRow | "new" | null>(null);
  const { query } = useAdminSearch();
  const visible = methods.filter((method) => matchesSearch(query, method.name));
  const current = editing === "new" ? null : editing;
  const close = () => setEditing(null);

  return (
    <div>
      <AdminPageHeader
        title="Payment Methods"
        description="Choose how customers can pay, and which money the cashier keeps. Money the cashier does not hold is subtracted from cash at hand."
        actions={<button type="button" onClick={() => setEditing("new")} className={primaryButton}>+ Add method</button>}
      />

      <AdminDialog
        open={editing !== null}
        title={current ? "Edit payment method" : "Add payment method"}
        description="Changes apply to the open day and later days. Closed days stay as they are."
        onClose={close}
      >
        {editing ? (
          <MoneyForm action={savePaymentMethod} submitLabel={current ? "Save changes" : "Add method"} onDone={close} onCancel={close}>
            {current ? <input type="hidden" name="id" value={current.id} /> : null}
            <div>
              <label htmlFor="name" className={labelClass}>Name</label>
              <input id="name" name="name" required maxLength={60} defaultValue={current?.name} placeholder="e.g. Bank transfer" className={inputClass} />
            </div>
            <label className="flex items-start gap-2.5 text-sm text-[#444]">
              <input type="checkbox" name="heldByCashier" defaultChecked={current?.heldByCashier} className="mt-0.5 h-4 w-4 shrink-0 accent-tarto-red" />
              <span>
                The cashier holds this money
                <span className="block text-xs text-[#777]">Tick it to count in cash at hand. Leave it empty when the supervisor or a merchant account has the money.</span>
              </span>
            </label>
            {current ? (
              <label className="flex items-center gap-2.5 text-sm text-[#444]">
                <input type="checkbox" name="active" defaultChecked={current.active} className="h-4 w-4 accent-tarto-red" />
                Show it when recording sales and expenses
              </label>
            ) : null}
          </MoneyForm>
        ) : null}
      </AdminDialog>

      <div className={`${cardClass} mt-6 overflow-x-auto`}>
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#F0F0F0] text-xs font-semibold uppercase tracking-wide text-[#777]">
              <th className="px-5 py-3.5">Method</th>
              <th className="px-5 py-3.5">Cash at hand</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="text-[#555]">
            {visible.length === 0 ? (
              <tr><td colSpan={4} className="px-5 py-12 text-center text-[#777]">No payment methods found.</td></tr>
            ) : visible.map((method) => (
              <tr key={method.id} className="border-b border-[#F5F5F5] last:border-0">
                <td className="px-5 py-4 font-semibold text-[#2B2B2B]">{method.name}</td>
                <td className="px-5 py-4">{method.heldByCashier ? "Counted" : "Subtracted"}</td>
                <td className="px-5 py-4">{method.active ? "Active" : "Hidden"}</td>
                <td className="px-5 py-4">
                  <div className="flex items-center justify-end gap-3">
                    <button type="button" onClick={() => setEditing(method)} aria-label={`Edit ${method.name}`} className="text-sm font-semibold text-[#2563EB] hover:underline">Edit</button>
                    {!method.used ? (
                      <ConfirmDeleteForm action={deletePaymentMethod} message={`Delete "${method.name}"? This cannot be undone.`}>
                        <input type="hidden" name="id" value={method.id} />
                        <button type="submit" aria-label={`Delete ${method.name}`} className="text-sm font-semibold text-tarto-red hover:underline">Delete</button>
                      </ConfirmDeleteForm>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
