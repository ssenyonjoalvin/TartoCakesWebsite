"use client";

import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AddUserDialog from "@/components/admin/AddUserDialog";
import AdminTable, { StatusBadge } from "@/components/admin/table/AdminTable";
import TablePagination from "@/components/admin/TablePagination";
import type { StaffRoleOption } from "@/components/admin/AdminUserForm";
import UserRowActions from "@/components/admin/UserRowActions";
import { useTablePagination } from "@/components/admin/useTablePagination";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  /** "ADMIN", "EDITOR" or the id of a role made by an admin. */
  roleChoice: string;
  roleLabel: string;
  active: boolean;
  lastLoginLabel: string;
  postCount: number;
};

type Props = {
  staffRoles: StaffRoleOption[];
  users: AdminUserRow[];
  currentUserId: string;
};

export default function AdminUsersTable({ users, staffRoles, currentUserId }: Props) {
  const { query } = useAdminSearch();
  const visible = users.filter((user) =>
    matchesSearch(query, user.name, user.email, user.roleLabel)
  );
  const pagination = useTablePagination(visible, query);

  return (
    <div>
      <AdminPageHeader
        title="User Management"
        description="Track who can sign in to admin, and who authored each blog post."
        actions={<AddUserDialog staffRoles={staffRoles} />}
      />

      <AdminTable
        className="mt-6"
        headings={["Name", "Email", "Role", "Last login", "Posts", { label: "Actions", hidden: true }]}
        empty={pagination.total === 0 ? (query.trim() ? "No users match this search." : "No users yet.") : null}
        footer={
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            label="users"
          />
        }
      >
        {pagination.items.map((user) => (
          <tr key={user.id}>
            <td className="min-w-44 font-semibold text-[#2B2B2B]">
              {user.name}
              {user.id === currentUserId ? <span className="ml-1.5 text-xs font-medium text-tarto-red">you</span> : null}
              <span className="ml-2.5">
                <StatusBadge tone={user.active ? "good" : "muted"}>{user.active ? "Active" : "Disabled"}</StatusBadge>
              </span>
            </td>
            <td>{user.email}</td>
            <td className="whitespace-nowrap">{user.roleLabel}</td>
            <td className="whitespace-nowrap">{user.lastLoginLabel}</td>
            <td>{user.postCount}</td>
            <td>
              <UserRowActions
                user={{
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  roleChoice: user.roleChoice,
                  active: user.active,
                }}
                staffRoles={staffRoles}
                canRemove={user.id !== currentUserId}
              />
            </td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
