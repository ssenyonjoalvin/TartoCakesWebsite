import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/auth";

export default async function NewAdminUserPage() {
  await requireAdminSession("ADMIN");

  redirect("/admin/users");
}
