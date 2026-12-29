"use server";

import { revalidatePath } from "next/cache";
import { parseAmount } from "@/lib/accounting";
import { AccountingError, setAgreedPrice } from "@/lib/accounting-days";
import { prisma } from "@/lib/prisma";
import { requireActionAccess } from "@/lib/auth";
import type { OrderStatus } from "@/generated/prisma/client";

const allowed: OrderStatus[] = [
  "NEW",
  "CONTACTED",
  "QUOTED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
];

export async function updateOrderStatus(formData: FormData) {
  await requireActionAccess("orders.manage");

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim() as OrderStatus;
  if (!id || !allowed.includes(status)) return;

  await prisma.cakeOrder.update({
    where: { id },
    data: { status },
  });

  revalidatePath("/admin/orders");
  revalidatePath("/admin", "layout");
}

export async function updateAgreedPrice(
  _prev: { error?: string },
  formData: FormData
): Promise<{ error?: string }> {
  await requireActionAccess("orders.manage");

  const price = parseAmount(formData.get("agreedPrice"));
  if (price === null) {
    return { error: "Enter the price in whole shillings, such as 120,000." };
  }
  try {
    await setAgreedPrice(String(formData.get("id") ?? ""), price);
  } catch (error) {
    if (error instanceof AccountingError) return { error: error.message };
    console.error("Saving the agreed price failed:", error);
    return { error: "Could not save. Please try again." };
  }
  revalidatePath("/admin/orders");
  return {};
}
