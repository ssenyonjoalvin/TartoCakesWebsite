import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/auth";

export default async function AdminSettingsPage() {
  await requireAdminSession();

  redirect("/admin/settings/flavors");
}
