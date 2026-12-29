import type { Prisma } from "@/generated/prisma/client";
import {
  calculateDay,
  totalsByMethod,
  type DayFigures,
  type MethodTotal,
} from "@/lib/accounting";
import { orderCode, orderWhere } from "@/lib/admin-orders";
import { pageInfo, type PageInfo } from "@/lib/admin-table-query";
import { prisma } from "@/lib/prisma";
import { todayInKampala } from "@/lib/quote-form";

export type EntryRow = {
  id: string;
  kind: "payment" | "expense";
  title: string;
  description: string;
  method: string;
  amount: number;
  time: string;
  recordedBy: string;
  voided: { by: string; reason: string } | null;
};

export type DayView = {
  id: string;
  date: string;
  dateLabel: string;
  openedBy: string;
  figures: DayFigures;
  salesByMethod: MethodTotal[];
  /** Null while the day is open. */
  closing: {
    countedCash: number;
    difference: number;
    note: string | null;
    by: string;
    time: string;
  } | null;
  reopenedBy: string | null;
  entries: EntryRow[];
};

export type OrderChoice = {
  id: string;
  code: string;
  name: string;
  cake: string;
  agreedPrice: number | null;
  paid: number;
};

export function dateLabel(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Kampala",
  });
}

/** Includes the date, because a forgotten day can be closed the next morning. */
function timeLabel(date: Date) {
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Kampala",
  });
}

const method = { select: { id: true, name: true, heldByCashier: true } };
const include = {
  payments: {
    include: {
      method,
      order: { select: { id: true, status: true, name: true } },
    },
  },
  expenses: { include: { method } },
} satisfies Prisma.BusinessDayInclude;

type DayRecord = Prisma.BusinessDayGetPayload<{ include: typeof include }>;

function voidDetails(row: {
  voidedAt: Date | null;
  voidedByName: string | null;
  voidReason: string | null;
}) {
  return row.voidedAt
    ? { by: row.voidedByName ?? "", reason: row.voidReason ?? "" }
    : null;
}

function toDayView(day: DayRecord): DayView {
  const toEntry = (row: DayRecord["payments"][number] | DayRecord["expenses"][number]) => ({
    amount: row.amount,
    voided: row.voidedAt !== null,
    method: row.method,
  });
  const payments = day.payments.map(toEntry);
  const closed = day.openSlot === null;

  // A closed day shows what was saved at the time. Only an open one is worked
  // out again, because the admin may since have changed a payment method.
  const figures: DayFigures = closed
    ? {
        openingCash: day.openingCash,
        sales: day.sales ?? 0,
        totalSales: day.openingCash + (day.sales ?? 0),
        cashierExpenses: day.cashierExpenses ?? 0,
        otherExpenses: day.otherExpenses ?? 0,
        salesNotHeld: day.salesNotHeld ?? 0,
        cashAtHand: day.expectedCash ?? 0,
      }
    : calculateDay({
        openingCash: day.openingCash,
        payments,
        expenses: day.expenses.map(toEntry),
      });

  const entries = [
    ...day.payments.map((row) => ({
      at: row.createdAt,
      row: {
        id: row.id,
        kind: "payment" as const,
        title: row.order
          ? `${orderCode(row.order.id, row.order.status)} · ${row.order.name}`
          : "Walk-in",
        description: row.description,
        method: row.method.name,
        amount: row.amount,
        time: timeLabel(row.createdAt),
        recordedBy: row.recordedByName,
        voided: voidDetails(row),
      },
    })),
    ...day.expenses.map((row) => ({
      at: row.createdAt,
      row: {
        id: row.id,
        kind: "expense" as const,
        title: "Expense",
        description: row.description,
        method: row.method.name,
        amount: row.amount,
        time: timeLabel(row.createdAt),
        recordedBy: row.recordedByName,
        voided: voidDetails(row),
      },
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .map((item) => item.row);

  return {
    id: day.id,
    date: day.date,
    dateLabel: dateLabel(day.date),
    openedBy: day.openedByName,
    figures,
    salesByMethod: closed
      ? ((day.salesByMethod ?? []) as MethodTotal[])
      : totalsByMethod(payments),
    closing:
      closed && day.closedAt
        ? {
            countedCash: day.countedCash ?? 0,
            difference: (day.countedCash ?? 0) - (day.expectedCash ?? 0),
            note: day.note,
            by: day.closedByName ?? "",
            time: timeLabel(day.closedAt),
          }
        : null,
    reopenedBy: day.reopenedByName,
    entries,
  };
}

/** The open day, or else the last closed one, with what is needed to record. */
export async function getLedger() {
  const [latest, methods] = await Promise.all([
    prisma.businessDay.findFirst({ orderBy: { date: "desc" }, include }),
    prisma.paymentMethod.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, heldByCashier: true },
    }),
  ]);
  return {
    today: todayInKampala(),
    day: latest ? toDayView(latest) : null,
    methods,
  };
}

export async function getDay(id: string) {
  const day = await prisma.businessDay.findUnique({ where: { id }, include });
  return day ? toDayView(day) : null;
}

export type HistoryRow = {
  id: string;
  dateLabel: string;
  openingCash: number;
  /** Null while the day is still open. */
  closed: {
    sales: number;
    cashierExpenses: number;
    salesNotHeld: number;
    expectedCash: number;
    countedCash: number;
  } | null;
};

export async function getHistory(
  requestedPage: number
): Promise<{ days: HistoryRow[]; pagination: PageInfo }> {
  const { skip, take, ...pagination } = pageInfo(
    await prisma.businessDay.count(),
    requestedPage
  );
  const days = await prisma.businessDay.findMany({
    orderBy: { date: "desc" },
    skip,
    take,
  });
  return {
    days: days.map((day) => ({
      id: day.id,
      dateLabel: dateLabel(day.date),
      openingCash: day.openingCash,
      closed: day.openSlot
        ? null
        : {
            sales: day.sales ?? 0,
            cashierExpenses: day.cashierExpenses ?? 0,
            salesNotHeld: day.salesNotHeld ?? 0,
            expectedCash: day.expectedCash ?? 0,
            countedCash: day.countedCash ?? 0,
          },
    })),
    pagination,
  };
}

/** Closed days in small batches for the export, newest first. */
export async function* closedDayBatches(batchSize = 200) {
  let before: string | undefined;
  while (true) {
    const rows = await prisma.businessDay.findMany({
      where: { openSlot: null, ...(before ? { date: { lt: before } } : {}) },
      orderBy: { date: "desc" },
      take: batchSize,
    });
    if (rows.length > 0) yield rows;
    if (rows.length < batchSize) return;
    before = rows[rows.length - 1].date;
  }
}

/** Only what the till needs, so a cashier never receives contact details. */
export async function findOrdersToPay(search: string): Promise<OrderChoice[]> {
  const orders = await prisma.cakeOrder.findMany({
    where: { AND: [orderWhere("all", search), { status: { not: "CANCELLED" } }] },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 8,
    select: {
      id: true,
      status: true,
      name: true,
      cakeName: true,
      agreedPrice: true,
      cake: { select: { name: true } },
      payments: { where: { voidedAt: null }, select: { amount: true } },
    },
  });
  return orders.map((order) => ({
    id: order.id,
    code: orderCode(order.id, order.status),
    name: order.name,
    cake: order.cakeName ?? order.cake?.name ?? "Custom cake",
    agreedPrice: order.agreedPrice,
    paid: order.payments.reduce((total, payment) => total + payment.amount, 0),
  }));
}
