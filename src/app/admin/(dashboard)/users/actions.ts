"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { destroyUserSessions, requireActionAccess } from "@/lib/auth";
import { hashPassword } from "@/lib/password";

export type UserFormState = {
  error?: string;
};

/** The form sends "ADMIN", "EDITOR" or the id of a role made by an admin. */
async function parseRole(value: FormDataEntryValue | null) {
  const choice = String(value ?? "");
  if (choice === "ADMIN" || choice === "EDITOR") {
    return { role: choice, staffRoleId: null } as const;
  }
  const staffRole = await prisma.staffRole.findUnique({
    where: { id: choice },
    select: { id: true },
  });
  return staffRole
    ? ({ role: "EDITOR", staffRoleId: staffRole.id } as const)
    : null;
}

const UNKNOWN_ROLE = "That role no longer exists. Choose another one.";

export async function createAdminUser(
  _prev: UserFormState,
  formData: FormData
): Promise<UserFormState> {
  await requireActionAccess("ADMIN");

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const access = await parseRole(formData.get("role"));
  if (!access) return { error: UNKNOWN_ROLE };

  if (!name || !email || !password) {
    return { error: "Name, email, and password are required." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const exists = await prisma.adminUser.findUnique({ where: { email } });
  if (exists) return { error: "That email is already in use." };

  await prisma.adminUser.create({
    data: {
      name,
      email,
      passwordHash: hashPassword(password),
      ...access,
      active: true,
    },
  });

  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function updateAdminUser(
  _prev: UserFormState,
  formData: FormData
): Promise<UserFormState> {
  const session = await requireActionAccess("ADMIN");

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const access = await parseRole(formData.get("role"));
  if (!access) return { error: UNKNOWN_ROLE };
  const active = formData.get("active") === "on";

  if (!id || !name || !email) {
    return { error: "Name and email are required." };
  }
  if (password && password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const current = await prisma.adminUser.findUnique({ where: { id } });
  if (!current) return { error: "User not found." };

  if (id === session.id && !active) {
    return { error: "You cannot deactivate your own account." };
  }
  if (id === session.id && access.role !== "ADMIN") {
    return { error: "You cannot remove your own admin role." };
  }

  const emailTaken = await prisma.adminUser.findFirst({
    where: { email, NOT: { id } },
  });
  if (emailTaken) return { error: "That email is already in use." };

  if (current.role === "ADMIN" && access.role !== "ADMIN") {
    const otherAdmins = await prisma.adminUser.count({
      where: { role: "ADMIN", active: true, NOT: { id } },
    });
    if (otherAdmins === 0) {
      return { error: "Keep at least one active admin." };
    }
  }

  await prisma.adminUser.update({
    where: { id },
    data: {
      name,
      email,
      ...access,
      active,
      ...(password ? { passwordHash: hashPassword(password) } : {}),
    },
  });

  if (!active || (password && id !== session.id)) {
    await destroyUserSessions(id);
  }

  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function deleteAdminUser(formData: FormData) {
  const session = await requireActionAccess("ADMIN");

  const id = String(formData.get("id") ?? "");
  if (!id || id === session.id) return;

  const user = await prisma.adminUser.findUnique({ where: { id } });
  if (!user) return;

  if (user.role === "ADMIN") {
    const otherAdmins = await prisma.adminUser.count({
      where: { role: "ADMIN", active: true, NOT: { id } },
    });
    if (otherAdmins === 0) return;
  }

  await prisma.adminUser.delete({ where: { id } });
  revalidatePath("/admin/users");
}
