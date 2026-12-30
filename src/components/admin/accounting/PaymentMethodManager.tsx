"use client";

import { useState } from "react";
import { deletePaymentMethod, savePaymentMethod } from "@/app/admin/(dashboard)/settings/payment-methods/actions";
import { inputClass, labelClass, MoneyForm, primaryButton } from "@/components/admin/accounting/fields";
import AdminDialog from "@/components/admin/AdminDialog";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";
import AdminTable, { StatusBadge } from "@/components/admin/table/AdminTable";
import RowMenu from "@/components/admin/table/RowMenu";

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

      <AdminTable
        className="mt-6"
        headings={["Method", "Cash at hand", { label: "Actions", hidden: true }]}
        empty={visible.length === 0 ? "No payment methods found." : null}
      >
        {visible.map((method) => (
          <tr key={method.id}>
            <td>
              <span className="mr-2.5 font-semibold text-[#2B2B2B]">{method.name}</span>
              <StatusBadge tone={method.active ? "good" : "muted"}>{method.active ? "Active" : "Hidden"}</StatusBadge>
            </td>
            <td>{method.heldByCashier ? "Counted" : "Subtracted"}</td>
            <td>
              <RowMenu
                label={method.name}
                actions={[
                  { label: "Edit", onSelect: () => setEditing(method) },
                  ...(!method.used
                    ? [
                        {
                          label: "Delete",
                          danger: true,
                          action: deletePaymentMethod,
                          fields: { id: method.id },
                          confirm: `Delete "${method.name}"? This cannot be undone.`,
                        },
                      ]
                    : []),
                ]}
              />
            </td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
