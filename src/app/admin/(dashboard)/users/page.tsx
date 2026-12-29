import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/auth";
import { roleLabel } from "@/lib/permissions";
import AdminUsersTable from "@/components/admin/AdminUsersTable";

export const metadata: Metadata = { title: "User Management" };

function formatDate(value: Date | null) {
  if (!value) return "Never";
  return value.toLocaleString("en-UG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AdminUsersPage() {
  const session = await requireAdminSession("ADMIN");

  const [users, staffRoles] = await Promise.all([
    prisma.adminUser.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        staffRole: { select: { name: true } },
        _count: { select: { blogPosts: true } },
      },
    }),
    prisma.staffRole.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <AdminUsersTable
      staffRoles={staffRoles}
      currentUserId={session.id}
      users={users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        roleChoice: user.staffRoleId ?? user.role,
        roleLabel: roleLabel(user),
        active: user.active,
        lastLoginLabel: formatDate(user.lastLoginAt),
        postCount: user._count.blogPosts,
      }))}
    />
  );
}
