/**
 * The money rules, with no database or screen code, so they are easy to test.
 * All amounts are whole Uganda shillings.
 */

/** One payment or expense, with what the sums need to know about it. */
export type Entry = {
  amount: number;
  /** A cancelled entry. It stays visible but must not count. */
  voided: boolean;
  method: {
    id: string;
    name: string;
    /** The admin's switch: true when the cashier keeps this money. */
    heldByCashier: boolean;
  };
};

export type DayFigures = {
  openingCash: number;
  /** Everything customers paid today, by every method. */
  sales: number;
  /** Opening cash plus today's sales. */
  totalSales: number;
  /** Expenses paid from money the cashier holds. */
  cashierExpenses: number;
  /** Expenses paid from money someone else holds. Shown, never subtracted. */
  otherExpenses: number;
  /** The part of today's sales that someone else holds, such as mobile money. */
  salesNotHeld: number;
  /** What should be in the cashier's hands. */
  cashAtHand: number;
};

/** Adds up entries that were not voided, optionally only some of them. */
function sum(entries: Entry[], include: (entry: Entry) => boolean = () => true) {
  return entries
    .filter((entry) => !entry.voided && include(entry))
    .reduce((total, entry) => total + entry.amount, 0);
}

const isHeld = (entry: Entry) => entry.method.heldByCashier;
const isNotHeld = (entry: Entry) => !entry.method.heldByCashier;

/**
 * The owner's rule:
 *   total sales  = opening cash + today's sales
 *   cash at hand = total sales - expenses - money the cashier does not hold
 *
 * An expense paid from money the cashier never held cannot reduce their cash,
 * so it is only reported. A negative result is kept: it means something is
 * missing from the records, and showing zero would hide that.
 */
export function calculateDay(input: {
  openingCash: number;
  payments: Entry[];
  expenses: Entry[];
}): DayFigures {
  const sales = sum(input.payments);
  const salesNotHeld = sum(input.payments, isNotHeld);
  const cashierExpenses = sum(input.expenses, isHeld);
  const totalSales = input.openingCash + sales;

  return {
    openingCash: input.openingCash,
    sales,
    totalSales,
    cashierExpenses,
    otherExpenses: sum(input.expenses, isNotHeld),
    salesNotHeld,
    cashAtHand: totalSales - cashierExpenses - salesNotHeld,
  };
}

export type MethodTotal = {
  id: string;
  name: string;
  heldByCashier: boolean;
  total: number;
};

/** Today's sales split by payment method, in the order they first appear. */
export function totalsByMethod(entries: Entry[]): MethodTotal[] {
  const totals = new Map<string, MethodTotal>();
  for (const { amount, voided, method } of entries) {
    if (voided) continue;
    const row = totals.get(method.id);
    if (row) row.total += amount;
    else totals.set(method.id, { ...method, total: amount });
  }
  return [...totals.values()];
}

/** A typing slip above this is far likelier than a real cake payment. */
export const MAX_AMOUNT = 100_000_000;

/** For a whole drawer rather than one payment. Just under the database limit. */
export const MAX_CASH = 2_000_000_000;

/** Reads "50000", "50,000" or "UGX 50,000". Anything unclear gives null. */
export function parseAmount(value: unknown, max = MAX_AMOUNT): number | null {
  const text = String(value ?? "").trim().replace(/^UGX\s*/i, "");
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(text)) return null;
  const amount = Number(text.replaceAll(",", ""));
  return amount <= max ? amount : null;
}
