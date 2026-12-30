"use server";

import { revalidatePath } from "next/cache";
import { requireActionAccess } from "@/lib/auth";
import { missingForAccounting, parsePermissions } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export type RoleFormState = { error?: string };

const NAME_MAX = 60;
const RESERVED = ["admin", "editor"];

function errorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error
    ? String(error.code)
    : "";
}

/** Creates a role, or changes one when the form carries its id. */
export async function saveStaffRole(
  _prev: RoleFormState,
  formData: FormData
): Promise<RoleFormState> {
  await requireActionAccess("ADMIN");

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const permissions = parsePermissions(formData.getAll("permissions"));

  if (!name) return { error: "Give the role a name." };
  if (name.length > NAME_MAX) {
    return { error: `The name must be ${NAME_MAX} characters or fewer.` };
  }
  if (RESERVED.includes(name.toLowerCase())) {
    return { error: "Admin and Editor are built in. Choose another name." };
  }
  if (permissions.length === 0) {
    return { error: "Choose at least one thing this role can do." };
  }

  if (missingForAccounting(permissions)) {
    return {
      error: 'Opening, closing and reopening a day also need "Record sales and expenses".',
    };
  }

  try {
    if (id) {
      await prisma.staffRole.update({ where: { id }, data: { name, permissions } });
    } else {
      await prisma.staffRole.create({ data: { name, permissions } });
    }
  } catch (error) {
    if (errorCode(error) === "P2002") {
      return { error: "Another role already has that name." };
    }
    if (errorCode(error) === "P2025") {
      return { error: "That role no longer exists. Refresh the page." };
    }
    console.error("Saving staff role failed:", error);
    return { error: "Could not save. Please try again." };
  }

  revalidatePath("/admin", "layout");
  return {};
}

export async function deleteStaffRole(formData: FormData) {
  await requireActionAccess("ADMIN");
  const id = String(formData.get("id") ?? "");

  // Only an unused role goes. The database refuses the rest as well, so a
  // person given this role at the same moment does not lose it.
  try {
    await prisma.staffRole.deleteMany({ where: { id, users: { none: {} } } });
  } catch (error) {
    console.error("Deleting staff role failed:", error);
  }
  revalidatePath("/admin/settings/roles");
}
