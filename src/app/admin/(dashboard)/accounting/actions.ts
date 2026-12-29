"use server";

import { revalidatePath } from "next/cache";
import { MAX_CASH, parseAmount } from "@/lib/accounting";
import {
  AccountingError,
  closeDay,
  openDay,
  recordExpense,
  recordPayment,
  reopenDay,
  voidEntry,
} from "@/lib/accounting-days";
import { findOrdersToPay } from "@/lib/accounting-view";
import { requireActionAccess } from "@/lib/auth";

export type AccountingFormState = { error?: string };

const TEXT_MAX = 255;

function text(formData: FormData, key: string, max = TEXT_MAX) {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

/** Runs one change and turns its outcome into something the form can show. */
async function attempt(work: () => Promise<unknown>): Promise<AccountingFormState> {
  try {
    await work();
  } catch (error) {
    // Refresh here too: the screen may be out of date, which is why it failed.
    revalidatePath("/admin/accounting", "layout");
    if (error instanceof AccountingError) return { error: error.message };
    console.error("Accounting change failed:", error);
    return { error: "Could not save. Check today's entries before trying again." };
  }
  revalidatePath("/admin/accounting", "layout");
  revalidatePath("/admin/orders");
  return {};
}

function requireAmount(value: number | null, message: string) {
  if (value === null) throw new AccountingError(message);
  return value;
}

function readEntry(formData: FormData) {
  const formId = text(formData, "formId", 64);
  if (!formId) throw new AccountingError("Refresh the page and try again.");
  return {
    formId,
    methodId: text(formData, "methodId"),
    description: text(formData, "description"),
    amount: requireAmount(
      parseAmount(formData.get("amount")),
      "Enter the amount in whole shillings, such as 50,000."
    ),
  };
}

function readWalkIn(formData: FormData) {
  // Someone who paid in full may leave their details, but has no other price.
  const paidPart = formData.get("paidPart") === "yes";
  return {
    price: paidPart
      ? requireAmount(
          parseAmount(formData.get("totalPrice")),
          "Enter the total price of the cake."
        )
      : null,
    name: text(formData, "customerName", 120),
    phone: text(formData, "customerPhone", 40),
    collectOn: text(formData, "collectOn", 10),
  };
}

export async function openDayAction(
  _prev: AccountingFormState,
  formData: FormData
): Promise<AccountingFormState> {
  const session = await requireActionAccess("accounting.close");
  return attempt(() =>
    openDay(session, parseAmount(formData.get("startingCash"), MAX_CASH))
  );
}

export async function recordSaleAction(
  _prev: AccountingFormState,
  formData: FormData
): Promise<AccountingFormState> {
  const session = await requireActionAccess("accounting.record");
  return attempt(async () => {
    const forOrder = formData.get("saleType") === "order";
    const orderId = text(formData, "orderId");
    if (forOrder && !orderId) throw new AccountingError("Choose the order.");
    await recordPayment(session, {
      ...readEntry(formData),
      orderId: forOrder ? orderId : null,
      agreedPrice: parseAmount(formData.get("agreedPrice")),
      walkIn: forOrder ? null : readWalkIn(formData),
    });
  });
}

export async function recordExpenseAction(
  _prev: AccountingFormState,
  formData: FormData
): Promise<AccountingFormState> {
  const session = await requireActionAccess("accounting.record");
  return attempt(async () => recordExpense(session, readEntry(formData)));
}

export async function voidEntryAction(
  _prev: AccountingFormState,
  formData: FormData
): Promise<AccountingFormState> {
  const session = await requireActionAccess("accounting.record");
  return attempt(() =>
    voidEntry(
      session,
      formData.get("kind") === "expense" ? "expense" : "payment",
      text(formData, "id"),
      text(formData, "reason")
    )
  );
}

export async function closeDayAction(
  _prev: AccountingFormState,
  formData: FormData
): Promise<AccountingFormState> {
  const session = await requireActionAccess("accounting.close");
  return attempt(async () =>
    closeDay(session, {
      dayId: text(formData, "dayId"),
      countedCash: requireAmount(
        parseAmount(formData.get("countedCash"), MAX_CASH),
        "Enter the cash you counted in whole shillings."
      ),
      note: text(formData, "note", 1000),
    })
  );
}

export async function reopenDayAction(
  _prev: AccountingFormState,
  formData: FormData
): Promise<AccountingFormState> {
  const session = await requireActionAccess("accounting.reopen");
  return attempt(() => reopenDay(session, text(formData, "dayId")));
}

export async function searchOrdersAction(search: string) {
  await requireActionAccess("accounting.record");
  return findOrdersToPay(String(search ?? "").trim().slice(0, 100));
}
