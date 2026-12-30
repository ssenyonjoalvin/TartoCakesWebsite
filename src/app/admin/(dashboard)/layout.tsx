import { requireAdminSession } from "@/lib/auth";
import { getAdminNotifications } from "@/lib/admin-notifications";
import AdminShell from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Protects this layout's own data only. Every page must check for itself.
  const session = await requireAdminSession();

  const notifications = await getAdminNotifications(session);

  return (
    <AdminShell
      name={session.name}
      email={session.email}
      access={{ role: session.role, permissions: session.permissions }}
      avatarUrl={session.avatarUrl}
      notifications={notifications}
    >
      {children}
    </AdminShell>
  );
}
