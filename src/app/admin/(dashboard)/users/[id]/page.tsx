import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/auth";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditAdminUserPage({ params }: Props) {
  await requireAdminSession();

  await params;
  redirect("/admin/users");
}
