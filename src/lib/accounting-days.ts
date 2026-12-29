import { Prisma } from "@/generated/prisma/client";
import { calculateDay, totalsByMethod, type Entry } from "@/lib/accounting";
import { prisma } from "@/lib/prisma";
import { parseEventDate, todayInKampala } from "@/lib/quote-form";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

/** A problem to show to the person as it is, unlike an unexpected failure. */
export class AccountingError extends Error {}

type Tx = Prisma.TransactionClient;
type Person = { name: string };

const NO_OPEN_DAY = "No day is open. Open the day first.";

/**
 * Runs money changes as one unit: everything is saved, or nothing is.
 *
 * ReadCommitted matters. Steps that wait for a lock must then see what the
 * other person just saved. The default level, on TiDB especially, would keep
 * showing the figures from before the wait.
 */
function inTransaction<T>(work: (tx: Tx) => Promise<T>) {
  return prisma.$transaction(work, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 5_000,
    timeout: 10_000,
  });
}

/**
 * Finds the open day and holds it until the transaction ends. Everything that
 * changes a day's money calls this first, so a payment can never slip in
 * between adding up the day and closing it.
 */
async function lockOpenDay(tx: Tx) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM business_days WHERE openSlot = 1 FOR UPDATE`;
  if (rows.length === 0) throw new AccountingError(NO_OPEN_DAY);
  return tx.businessDay.findUniqueOrThrow({ where: { id: rows[0].id } });
}

/** Locks an order, so two people cannot both take its last balance. */
async function lockOrder(tx: Tx, orderId: string) {
  await tx.$queryRaw`SELECT id FROM cake_orders WHERE id = ${orderId} FOR UPDATE`;
  const order = await tx.cakeOrder.findUnique({
    where: { id: orderId },
    select: { id: true, status: true, agreedPrice: true, updatedAt: true },
  });
  if (!order) throw new AccountingError("That order no longer exists.");
  const { _sum } = await tx.payment.aggregate({
    where: { orderId, voidedAt: null },
    _sum: { amount: true },
  });
  return { ...order, paid: _sum.amount ?? 0 };
}

const entrySelect = {
  amount: true,
  voidedAt: true,
  method: { select: { id: true, name: true, heldByCashier: true } },
} as const;

/** The day's payments and expenses, in the shape calculateDay() takes. */
export async function loadEntries(
  tx: Tx,
  dayId: string
): Promise<{ payments: Entry[]; expenses: Entry[] }> {
  const query = {
    where: { dayId },
    select: entrySelect,
    orderBy: { createdAt: "asc" as const },
  };
  const toEntry = (row: {
    amount: number;
    voidedAt: Date | null;
    method: Entry["method"];
  }): Entry => ({
    amount: row.amount,
    voided: row.voidedAt !== null,
    method: row.method,
  });
  const payments = await tx.payment.findMany(query);
  const expenses = await tx.expense.findMany(query);
  return { payments: payments.map(toEntry), expenses: expenses.map(toEntry) };
}

function isDuplicate(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/**
 * Starts today with the cash counted at the last closing. Only the very first
 * day has nothing to carry forward, so only then is startingCash used.
 */
export async function openDay(
  person: Person,
  startingCash: number | null = null
) {
  const today = todayInKampala();
  const latest = await prisma.businessDay.findFirst({
    orderBy: { date: "desc" },
  });

  if (latest?.openSlot) {
    throw new AccountingError(
      latest.date === today
        ? "Today is already open."
        : `${latest.date} is still open. Close it before starting today.`
    );
  }
  if (latest && latest.date >= today) {
    throw new AccountingError("Today has already been closed.");
  }
  const openingCash = latest ? latest.countedCash : startingCash;
  if (openingCash === null) {
    throw new AccountingError("Enter the cash you are starting with.");
  }

  try {
    return await prisma.businessDay.create({
      data: { date: today, openSlot: 1, openingCash, openedByName: person.name },
    });
  } catch (error) {
    if (isDuplicate(error)) {
      throw new AccountingError("Someone else has just opened the day.");
    }
    throw error;
  }
}

type NewEntry = {
  formId: string;
  methodId: string;
  amount: number;
  description: string;
};

async function requireActiveMethod(tx: Tx, id: string) {
  const method = await tx.paymentMethod.findUnique({ where: { id } });
  if (!method?.active) {
    throw new AccountingError("Choose a payment method from the list.");
  }
}

/**
 * The same form arriving twice is normal on a slow connection: the first one is
 * saved, so there is nothing to do. If it was changed in between, say so.
 */
function requireSameEntry(saved: NewEntry, entry: NewEntry) {
  if (saved.amount !== entry.amount || saved.methodId !== entry.methodId) {
    throw new AccountingError(
      "This entry was already saved with other details. Refresh the page to check it."
    );
  }
}

function requirePositive(amount: number) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AccountingError("Enter an amount above zero.");
  }
}

export type WalkIn = {
  /** The full price. Empty means the amount received is the full price. */
  price: number | null;
  name: string;
  phone: string;
  /** When they collect the cake, as YYYY-MM-DD, or blank. */
  collectOn: string;
};

/**
 * Decides whether a walk-in sale needs an order behind it. Someone who still
 * owes money is saved as an order with a balance, which makes them a debtor.
 * Someone who paid in full leaves their details only if they want to.
 */
async function createWalkInOrder(tx: Tx, entry: NewEntry, walkIn: WalkIn) {
  const price = walkIn.price ?? entry.amount;
  const name = walkIn.name.trim();
  const phone = walkIn.phone.trim();
  const cake = entry.description.trim();
  const owes = price > entry.amount;

  if (price < entry.amount) {
    throw new AccountingError("The amount received is more than the total price.");
  }
  if (!owes && !name && !phone && !walkIn.collectOn) return null;
  if (!name || !phone) {
    throw new AccountingError(
      owes
        ? "Enter the customer's name and phone, because they still owe money."
        : "Enter both the customer's name and phone, or leave both empty."
    );
  }
  if (owes && !cake) {
    throw new AccountingError("Say which cake this is for, because there is a balance.");
  }
  const phoneKey = normalizeWhatsAppNumber(phone);
  if (!phoneKey) {
    throw new AccountingError("Check the phone number. Use a format like 0700 123 456.");
  }
  const collectOn = walkIn.collectOn ? parseEventDate(walkIn.collectOn) : null;
  if (walkIn.collectOn && (!collectOn || walkIn.collectOn < todayInKampala())) {
    throw new AccountingError("The collection date cannot be in the past.");
  }

  // The open day is locked, so two tills cannot both add the same new person.
  // A known customer keeps their saved name; the order keeps the one given now.
  const customer =
    (await tx.customer.findFirst({
      where: { phoneKey },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    })) ??
    (await tx.customer.create({
      data: { name, phone, phoneKey },
      select: { id: true },
    }));

  const order = await tx.cakeOrder.create({
    data: {
      atCounter: true,
      customerId: customer.id,
      name,
      phone,
      email: "",
      message: "",
      cakeName: cake.slice(0, 191) || null,
      eventDate: collectOn,
      agreedPrice: price,
      // Nothing left to pay or collect means the order is finished.
      status: owes || collectOn ? "CONFIRMED" : "COMPLETED",
    },
    select: { id: true },
  });
  return order.id;
}

/** Saves money received, for a walk-in or towards an order. */
export async function recordPayment(
  person: Person,
  entry: NewEntry & {
    orderId?: string | null;
    agreedPrice?: number | null;
    walkIn?: WalkIn | null;
  }
) {
  requirePositive(entry.amount);
  await inTransaction(async (tx) => {
    const day = await lockOpenDay(tx);
    const saved = await tx.payment.findUnique({ where: { formId: entry.formId } });
    if (saved) return requireSameEntry(saved, entry);
    await requireActiveMethod(tx, entry.methodId);

    if (entry.orderId) {
      const order = await lockOrder(tx, entry.orderId);
      if (order.status === "CANCELLED") {
        throw new AccountingError("This order is cancelled.");
      }
      const price = order.agreedPrice ?? entry.agreedPrice ?? null;
      if (price === null || price <= 0) {
        throw new AccountingError("Enter the price agreed with the customer.");
      }
      const balance = price - order.paid;
      if (entry.amount > balance) {
        throw new AccountingError(
          `That is more than the balance of UGX ${balance.toLocaleString("en-US")}.`
        );
      }
      if (order.agreedPrice === null) {
        await savePrice(tx, order, price);
      }
    }
    const orderId =
      entry.orderId ||
      (entry.walkIn ? await createWalkInOrder(tx, entry, entry.walkIn) : null);

    await tx.payment.create({
      data: {
        formId: entry.formId,
        dayId: day.id,
        methodId: entry.methodId,
        orderId,
        amount: entry.amount,
        description: entry.description,
        recordedByName: person.name,
      },
    });
  });
}

export async function recordExpense(person: Person, entry: NewEntry) {
  requirePositive(entry.amount);
  if (!entry.description.trim()) {
    throw new AccountingError("Say what the money was spent on.");
  }
  await inTransaction(async (tx) => {
    const day = await lockOpenDay(tx);
    const saved = await tx.expense.findUnique({ where: { formId: entry.formId } });
    if (saved) return requireSameEntry(saved, entry);
    await requireActiveMethod(tx, entry.methodId);
    await tx.expense.create({
      data: {
        formId: entry.formId,
        dayId: day.id,
        methodId: entry.methodId,
        amount: entry.amount,
        description: entry.description,
        recordedByName: person.name,
      },
    });
  });
}

/** The dashboard reads updatedAt as the sale date, so a price must not move it. */
function savePrice(
  tx: Tx,
  order: { id: string; updatedAt: Date },
  agreedPrice: number
) {
  return tx.cakeOrder.update({
    where: { id: order.id },
    data: { agreedPrice, updatedAt: order.updatedAt },
  });
}

export async function setAgreedPrice(orderId: string, agreedPrice: number) {
  requirePositive(agreedPrice);
  await inTransaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (agreedPrice < order.paid) {
      throw new AccountingError(
        `The customer has already paid UGX ${order.paid.toLocaleString("en-US")}.`
      );
    }
    await savePrice(tx, order, agreedPrice);
  });
}

/**
 * A walk-in order exists only because of its first payment. If every payment
 * was a mistake the order was too, and must not leave a debtor behind.
 */
async function cancelEmptyWalkIn(tx: Tx, paymentId: string) {
  const { order } = await tx.payment.findUniqueOrThrow({
    where: { id: paymentId },
    select: { order: { select: { id: true, atCounter: true } } },
  });
  if (!order?.atCounter) return;
  const { paid } = await lockOrder(tx, order.id);
  if (paid === 0) {
    await tx.cakeOrder.update({
      where: { id: order.id },
      data: { status: "CANCELLED" },
    });
  }
}

/** Cancels a mistake on the open day. Closed days cannot change. */
export async function voidEntry(
  person: Person,
  kind: "payment" | "expense",
  id: string,
  reason: string
) {
  if (!reason.trim()) {
    throw new AccountingError("Say why this entry is wrong.");
  }
  await inTransaction(async (tx) => {
    const day = await lockOpenDay(tx);
    const change = {
      where: { id, dayId: day.id, voidedAt: null },
      data: {
        voidedAt: new Date(),
        voidedByName: person.name,
        voidReason: reason.trim(),
      },
    };
    const { count } =
      kind === "payment"
        ? await tx.payment.updateMany(change)
        : await tx.expense.updateMany(change);
    if (count === 0) {
      throw new AccountingError(
        "Only an entry from the open day can be cancelled, and only once."
      );
    }
    if (kind === "payment") await cancelEmptyWalkIn(tx, id);
  });
}

/**
 * Closes the open day and saves its figures for good.
 *
 * dayId is the day the person was looking at. If another day is open by now,
 * their count belongs to the wrong day.
 */
export async function closeDay(
  person: Person,
  input: { dayId: string; countedCash: number; note: string }
) {
  if (!Number.isInteger(input.countedCash) || input.countedCash < 0) {
    throw new AccountingError("Enter the cash you counted.");
  }

  return inTransaction(async (tx) => {
    const day = await lockOpenDay(tx);
    if (day.id !== input.dayId) {
      throw new AccountingError("This day is already closed. Refresh the page.");
    }

    // Every step uses tx. A change made with prisma instead would be saved on
    // its own and stay behind if a later step failed.
    const { payments, expenses } = await loadEntries(tx, day.id);
    const figures = calculateDay({
      openingCash: day.openingCash,
      payments,
      expenses,
    });

    const note = input.note.trim();
    if (input.countedCash !== figures.cashAtHand && !note) {
      throw new AccountingError(
        `The records say UGX ${figures.cashAtHand.toLocaleString("en-US")}. Add a note to explain the difference.`
      );
    }

    return tx.businessDay.update({
      where: { id: day.id },
      data: {
        openSlot: null,
        closedAt: new Date(),
        closedByName: person.name,
        sales: figures.sales,
        cashierExpenses: figures.cashierExpenses,
        otherExpenses: figures.otherExpenses,
        salesNotHeld: figures.salesNotHeld,
        // Both are kept: the gap between them is the shortage or surplus.
        expectedCash: figures.cashAtHand,
        countedCash: input.countedCash,
        note: note || null,
        salesByMethod: totalsByMethod(payments),
      },
    });
  });
}

/**
 * Opens the latest day again to correct it. Once a newer day exists it is too
 * late, because that day already started from this one's cash.
 */
export async function reopenDay(person: Person, dayId: string) {
  try {
    await inTransaction(async (tx) => {
      const latest = await tx.businessDay.findFirst({
        orderBy: { date: "desc" },
      });
      if (latest?.id !== dayId) {
        throw new AccountingError(
          "A newer day has started, so this one can no longer be reopened."
        );
      }
      if (latest.openSlot) throw new AccountingError("This day is already open.");

      await tx.businessDay.update({
        where: { id: dayId },
        data: {
          openSlot: 1,
          reopenedAt: new Date(),
          reopenedByName: person.name,
          closedAt: null,
          closedByName: null,
          sales: null,
          cashierExpenses: null,
          otherExpenses: null,
          salesNotHeld: null,
          expectedCash: null,
          countedCash: null,
          salesByMethod: Prisma.DbNull,
        },
      });
    });
  } catch (error) {
    if (isDuplicate(error)) throw new AccountingError("Another day is open.");
    throw error;
  }
}
