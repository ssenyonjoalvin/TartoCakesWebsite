import type { Metadata } from "next";
import StaffRoleManager from "@/components/admin/StaffRoleManager";
import { requireAdminSession } from "@/lib/auth";
import { parsePermissions } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Staff Roles" };

export default async function StaffRolesPage() {
  await requireAdminSession("ADMIN");

  const roles = await prisma.staffRole.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { users: true } } },
  });

  return (
    <StaffRoleManager
      roles={roles.map((role) => ({
        id: role.id,
        name: role.name,
        permissions: parsePermissions(role.permissions),
        userCount: role._count.users,
      }))}
    />
  );
}
