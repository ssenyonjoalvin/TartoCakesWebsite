"use client";

import { useEffect, useId, useRef, useState } from "react";
import AdminUserForm, { type StaffRoleOption } from "@/components/admin/AdminUserForm";
import RowMenu from "@/components/admin/table/RowMenu";
import { deleteAdminUser } from "@/app/admin/(dashboard)/users/actions";

type UserData = {
  id: string;
  name: string;
  email: string;
  roleChoice: string;
  active: boolean;
};

type Props = {
  user: UserData;
  staffRoles: StaffRoleOption[];
  canRemove: boolean;
};

export default function UserRowActions({ user, staffRoles, canRemove }: Props) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <RowMenu
        label={user.name}
        actions={[
          { label: "Edit", onSelect: () => setOpen(true) },
          ...(canRemove
            ? [
                {
                  label: "Remove",
                  danger: true,
                  action: deleteAdminUser,
                  fields: { id: user.id },
                  confirm: `Remove ${user.name}? This cannot be undone.`,
                },
              ]
            : []),
        ]}
      />

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#EBEBEB] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.18)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id={titleId} className="text-xl font-bold text-[#2B2B2B]">
                  Edit user
                </h2>
                <p className="mt-1 text-sm text-[#777]">
                  Update access for {user.name}. Blog posts they wrote stay
                  linked to this account.
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-1 text-lg leading-none text-[#888] hover:bg-[#F5F5F5] hover:text-tarto-ink"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <AdminUserForm
              key={user.id}
              user={user}
              staffRoles={staffRoles}
              embedded
              onCancel={() => setOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
