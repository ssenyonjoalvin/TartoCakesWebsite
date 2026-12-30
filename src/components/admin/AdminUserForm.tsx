"use client";

import { useActionState } from "react";
import Link from "next/link";
import { submitWithoutReset } from "@/components/admin/submitWithoutReset";
import {
  createAdminUser,
  updateAdminUser,
  type UserFormState,
} from "@/app/admin/(dashboard)/users/actions";

export type StaffRoleOption = { id: string; name: string };

type Props = {
  staffRoles: StaffRoleOption[];
  user?: {
    id: string;
    name: string;
    email: string;
    roleChoice: string;
    active: boolean;
  };
  embedded?: boolean;
  onCancel?: () => void;
};

const initialState: UserFormState = {};

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#E0E0E0] bg-[#F7F7F7] px-3 py-2.5 text-sm text-tarto-ink outline-none focus:border-tarto-red/40 focus:bg-white";

export default function AdminUserForm({ user, staffRoles, embedded, onCancel }: Props) {
  const action = user ? updateAdminUser : createAdminUser;
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form
      onSubmit={submitWithoutReset(formAction)}
      className={
        embedded
          ? "mt-5 space-y-4"
          : "mt-6 max-w-xl space-y-5 rounded-2xl border border-[#EBEBEB] bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]"
      }
    >
      {user ? <input type="hidden" name="id" value={user.id} /> : null}

      <div>
        <label htmlFor="name" className="text-sm font-bold text-tarto-ink">
          Full name
        </label>
        <input
          id="name"
          name="name"
          required
          defaultValue={user?.name}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="email" className="text-sm font-bold text-tarto-ink">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          defaultValue={user?.email}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="password" className="text-sm font-bold text-tarto-ink">
          {user ? "New password" : "Password"}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required={!user}
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
        <p className="mt-1 text-xs text-tarto-ink/55">
          {user
            ? "Leave blank to keep the current password."
            : "At least 8 characters."}
        </p>
      </div>

      <div>
        <label htmlFor="role" className="text-sm font-bold text-tarto-ink">
          Role
        </label>
        <select
          id="role"
          name="role"
          defaultValue={user?.roleChoice ?? "EDITOR"}
          className={inputClass}
        >
          <option value="EDITOR">Editor — orders, customers and website, no accounting</option>
          {staffRoles.map((role) => (
            <option key={role.id} value={role.id}>{role.name}</option>
          ))}
          <option value="ADMIN">Admin — full access, including users</option>
        </select>
      </div>

      {user ? (
        <label className="flex items-center gap-2 text-sm text-tarto-ink/80">
          <input
            type="checkbox"
            name="active"
            defaultChecked={user.active}
            className="h-4 w-4 rounded border-tarto-ink/30 accent-tarto-red"
          />
          Active — can sign in
        </label>
      ) : null}

      {state.error ? (
        <p className="rounded-md bg-tarto-red/10 px-3 py-2 text-sm text-tarto-red">
          {state.error}
        </p>
      ) : null}

      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-tarto-red px-5 py-2.5 text-sm font-bold text-white hover:bg-tarto-red/90 disabled:opacity-70"
        >
          {pending ? "Saving..." : user ? "Save changes" : "Add user"}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-semibold text-tarto-ink/60 hover:text-tarto-red"
          >
            Cancel
          </button>
        ) : (
          <Link
            href="/admin/users"
            className="text-sm font-semibold text-tarto-ink/60 hover:text-tarto-red"
          >
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
