"use client";

import { useActionState, useState } from "react";
import {
  deleteStaffRole,
  saveStaffRole,
  type RoleFormState,
} from "@/app/admin/(dashboard)/settings/roles/actions";
import AdminDialog from "@/components/admin/AdminDialog";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";
import AdminTable, { subText } from "@/components/admin/table/AdminTable";
import RowMenu from "@/components/admin/table/RowMenu";
import { submitWithoutReset } from "@/components/admin/submitWithoutReset";
import {
  EDITOR_PERMISSIONS,
  PERMISSIONS,
  type Permission,
} from "@/lib/permissions";

export type StaffRoleRow = {
  id: string;
  name: string;
  permissions: Permission[];
  userCount: number;
};

const groups = [...new Set(PERMISSIONS.map((item) => item.group))];

function labels(permissions: Permission[]) {
  return PERMISSIONS.filter((item) => permissions.includes(item.id))
    .map((item) => item.label)
    .join(", ");
}

function RoleForm({ role, onDone }: { role?: StaffRoleRow; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: RoleFormState, formData: FormData) => {
      const result = await saveStaffRole(prev, formData);
      if (!result.error) onDone();
      return result;
    },
    {}
  );

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="mt-5 space-y-5">
      {role ? <input type="hidden" name="id" value={role.id} /> : null}
      <div>
        <label htmlFor="role-name" className="text-sm font-semibold text-[#333]">
          Role name
        </label>
        <input
          id="role-name"
          name="name"
          required
          maxLength={60}
          defaultValue={role?.name}
          placeholder="e.g. Supervisor"
          className="mt-1.5 w-full rounded-xl border border-[#E0E0E0] bg-[#F7F7F7] px-3 py-2.5 text-sm outline-none focus:border-tarto-red/40 focus:bg-white"
        />
      </div>

      {groups.map((group) => (
        <fieldset key={group}>
          <legend className="text-sm font-semibold text-[#333]">{group}</legend>
          <div className="mt-2 space-y-2.5">
            {PERMISSIONS.filter((item) => item.group === group).map((item) => (
              <label key={item.id} className="flex items-start gap-2.5 text-sm text-[#444]">
                <input
                  type="checkbox"
                  name="permissions"
                  value={item.id}
                  defaultChecked={role?.permissions.includes(item.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-tarto-red"
                />
                <span>
                  {item.label}
                  {"hint" in item ? (
                    <span className="block text-xs text-[#777]">{item.hint}</span>
                  ) : null}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {state.error ? (
        <p role="alert" className="rounded-md bg-tarto-red/10 px-3 py-2 text-sm text-tarto-red">
          {state.error}
        </p>
      ) : null}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white disabled:opacity-70"
        >
          {pending ? "Saving..." : role ? "Save changes" : "Add role"}
        </button>
        <button type="button" onClick={onDone} className="text-sm font-semibold text-[#777] hover:text-tarto-red">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function StaffRoleManager({ roles }: { roles: StaffRoleRow[] }) {
  const [editing, setEditing] = useState<StaffRoleRow | "new" | null>(null);
  const { query } = useAdminSearch();
  const visible = roles.filter((role) =>
    matchesSearch(query, role.name, labels(role.permissions))
  );
  const close = () => setEditing(null);

  return (
    <div>
      <AdminPageHeader
        title="Staff Roles"
        description="Decide what each kind of staff member can see and do. Changes apply the next time they open a page."
        actions={
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white hover:bg-tarto-red/90"
          >
            + Add role
          </button>
        }
      />

      <AdminDialog
        open={editing !== null}
        title={editing === "new" ? "Add role" : "Edit role"}
        description="Tick everything this role should be able to do."
        onClose={close}
      >
        {editing ? (
          <RoleForm role={editing === "new" ? undefined : editing} onDone={close} />
        ) : null}
      </AdminDialog>

      <AdminTable className="mt-6" headings={["Role", "Can do", "Staff", { label: "Actions", hidden: true }]}>
        {[
          { name: "Admin", can: "Everything, including staff accounts, roles and the WhatsApp number" },
          { name: "Editor", can: labels(EDITOR_PERMISSIONS) },
        ].map((role) => (
          <tr key={role.name}>
            <td className="font-semibold text-[#2B2B2B]">{role.name}</td>
            <td className="min-w-60">{role.can}</td>
            <td>—</td>
            <td className={`whitespace-nowrap text-right ${subText}`}>Built in</td>
          </tr>
        ))}
        {visible.map((role) => (
          <tr key={role.id}>
            <td className="whitespace-nowrap font-semibold text-[#2B2B2B]">{role.name}</td>
            <td className="min-w-60">{labels(role.permissions) || "Nothing yet"}</td>
            <td>{role.userCount}</td>
            <td>
              <RowMenu
                label={role.name}
                actions={[
                  { label: "Edit", onSelect: () => setEditing(role) },
                  // A role that staff still have cannot be deleted.
                  ...(role.userCount === 0
                    ? [
                        {
                          label: "Delete",
                          danger: true,
                          action: deleteStaffRole,
                          fields: { id: role.id },
                          confirm: `Delete the role "${role.name}"? This cannot be undone.`,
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
