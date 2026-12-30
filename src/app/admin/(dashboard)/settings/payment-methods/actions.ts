"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requireActionAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type MethodFormState = { error?: string };

const NAME_MAX = 60;

function refresh() {
  revalidatePath("/admin/settings/payment-methods");
  revalidatePath("/admin/accounting", "layout");
}

/** Adds a method, or changes one when the form carries its id. */
export async function savePaymentMethod(
  _prev: MethodFormState,
  formData: FormData
): Promise<MethodFormState> {
  await requireActionAccess("accounting.methods");

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const heldByCashier = formData.get("heldByCashier") === "on";
  const active = !id || formData.get("active") === "on";

  if (!name) return { error: "Give the payment method a name." };
  if (name.length > NAME_MAX) {
    return { error: `The name must be ${NAME_MAX} characters or fewer.` };
  }

  try {
    if (id) {
      if (!active) {
        const others = await prisma.paymentMethod.count({
          where: { active: true, NOT: { id } },
        });
        if (others === 0) {
          return { error: "Keep at least one method, or no sales can be recorded." };
        }
      }
      await prisma.paymentMethod.update({
        where: { id },
        data: { name, heldByCashier, active },
      });
    } else {
      const { _max } = await prisma.paymentMethod.aggregate({
        _max: { sortOrder: true },
      });
      await prisma.paymentMethod.create({
        data: { name, heldByCashier, sortOrder: (_max.sortOrder ?? 0) + 1 },
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return { error: "Another payment method already has that name." };
      }
      if (error.code === "P2025") {
        return { error: "That method no longer exists. Refresh the page." };
      }
    }
    console.error("Saving payment method failed:", error);
    return { error: "Could not save. Please try again." };
  }

  refresh();
  return {};
}

/** Only for a method added by mistake. A used one is part of the records. */
export async function deletePaymentMethod(formData: FormData) {
  await requireActionAccess("accounting.methods");
  try {
    await prisma.paymentMethod.deleteMany({
      where: {
        id: String(formData.get("id") ?? ""),
        payments: { none: {} },
        expenses: { none: {} },
      },
    });
  } catch (error) {
    console.error("Deleting payment method failed:", error);
  }
  refresh();
}
