import { Prisma } from "@/generated/prisma/client";
import { dateLabel, timeLabel } from "@/lib/accounting-view";
import { orderCode, orderWhere } from "@/lib/admin-orders";
import {
  pageInfo,
  pageParam,
  searchParam,
  textParam,
  type SearchParams,
} from "@/lib/admin-table-query";
import { csvDownload } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { todayInKampala } from "@/lib/quote-form";
import { reportRange, type ReportRange } from "@/lib/report-range";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export type ReportKind = "sales" | "expenses";

export type ReportFilters = ReportRange & { methodId: string; search: string };

export type ReportRow = {
  id: string;
  dayId: string;
  /** The trading day it counts towards, which can differ from the clock. */
  date: string;
  dateLabel: string;
  time: string;
  title: string;
  orderCode: string;
  details: string;
  method: string;
  amount: number;
  recordedBy: string;
  voided: { by: string; reason: string } | null;
};

export function readReportFilters(params: SearchParams): ReportFilters {
  return {
    ...reportRange(
      {
        period: textParam(params, "period"),
        from: textParam(params, "from"),
        to: textParam(params, "to"),
      },
      todayInKampala()
    ),
    methodId: textParam(params, "method"),
    search: searchParam(params),
  };
}

function sharedWhere({ from, to, methodId }: ReportFilters) {
  return {
    day: { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } },
    ...(methodId ? { methodId } : {}),
  };
}

function salesWhere(filters: ReportFilters): Prisma.PaymentWhereInput {
  const { search } = filters;
  if (!search) return sharedWhere(filters);
  const phoneKey = normalizeWhatsAppNumber(search);
  return {
    ...sharedWhere(filters),
    OR: [
      { description: { contains: search } },
      { recordedByName: { contains: search } },
      { order: orderWhere("all", search) },
      ...(phoneKey ? [{ order: { customer: { phoneKey } } }] : []),
    ],
  };
}

function expensesWhere(filters: ReportFilters): Prisma.ExpenseWhereInput {
  const { search } = filters;
  if (!search) return sharedWhere(filters);
  return {
    ...sharedWhere(filters),
    OR: [
      { description: { contains: search } },
      { recordedByName: { contains: search } },
    ],
  };
}

const newestFirst = [
  { day: { date: "desc" as const } },
  { createdAt: "desc" as const },
  { id: "desc" as const },
];
const shared = {
  day: { select: { date: true } },
  method: { select: { name: true } },
};

type SharedRecord = {
  id: string;
  dayId: string;
  amount: number;
  createdAt: Date;
  recordedByName: string;
  voidedAt: Date | null;
  voidedByName: string | null;
  voidReason: string | null;
  day: { date: string };
  method: { name: string };
};

function toRow(
  record: SharedRecord,
  text: Pick<ReportRow, "title" | "orderCode" | "details">
): ReportRow {
  return {
    ...text,
    id: record.id,
    dayId: record.dayId,
    date: record.day.date,
    dateLabel: dateLabel(record.day.date),
    time: timeLabel(record.createdAt),
    method: record.method.name,
    amount: record.amount,
    recordedBy: record.recordedByName,
    voided: record.voidedAt
      ? { by: record.voidedByName ?? "", reason: record.voidReason ?? "" }
      : null,
  };
}

type Slice = { skip?: number; take?: number };

async function loadSales(where: Prisma.PaymentWhereInput, slice: Slice = {}) {
  const records = await prisma.payment.findMany({
    where,
    orderBy: newestFirst,
    ...slice,
    include: {
      ...shared,
      order: { select: { id: true, status: true, name: true, cakeName: true } },
    },
  });
  return records.map((record) =>
    toRow(record, {
      title: record.order?.name ?? "Walk-in",
      orderCode: record.order
        ? orderCode(record.order.id, record.order.status)
        : "",
      // A walk-in's cake is also its description, so do not show it twice.
      details: [...new Set([record.order?.cakeName, record.description])]
        .filter(Boolean)
        .join(" · "),
    })
  );
}

async function loadExpenses(where: Prisma.ExpenseWhereInput, slice: Slice = {}) {
  const records = await prisma.expense.findMany({
    where,
    orderBy: newestFirst,
    ...slice,
    include: shared,
  });
  return records.map((record) =>
    toRow(record, { title: record.description, orderCode: "", details: "" })
  );
}

/** One page of entries, with the total of every match and not just this page. */
export async function getReport(kind: ReportKind, params: SearchParams) {
  const filters = readReportFilters(params);
  const requestedPage = pageParam(params) ?? 1;
  const sales = salesWhere(filters);
  const expenses = expensesWhere(filters);
  const totals = { _sum: { amount: true }, _count: { _all: true } } as const;

  const [count, counted, methods] = await Promise.all([
    kind === "sales"
      ? prisma.payment.count({ where: sales })
      : prisma.expense.count({ where: expenses }),
    // Cancelled entries are listed, but are never part of the total.
    kind === "sales"
      ? prisma.payment.aggregate({ where: { AND: [sales, { voidedAt: null }] }, ...totals })
      : prisma.expense.aggregate({ where: { AND: [expenses, { voidedAt: null }] }, ...totals }),
    // Hidden methods too, because older entries still use them.
    prisma.paymentMethod.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  const { skip, take, ...pagination } = pageInfo(count, requestedPage);
  const rows =
    kind === "sales"
      ? await loadSales(sales, { skip, take })
      : await loadExpenses(expenses, { skip, take });

  return {
    rows,
    filters,
    methods,
    pagination,
    total: counted._sum.amount ?? 0,
    counted: counted._count._all,
  };
}

/**
 * Every matching entry in small batches. The ids are fixed first, so an entry
 * recorded meanwhile cannot repeat or skip a row.
 */
export async function* reportBatches(
  kind: ReportKind,
  filters: ReportFilters,
  batchSize = 200
) {
  const query = { orderBy: newestFirst, select: { id: true } };
  const found =
    kind === "sales"
      ? await prisma.payment.findMany({ where: salesWhere(filters), ...query })
      : await prisma.expense.findMany({ where: expensesWhere(filters), ...query });
  for (let start = 0; start < found.length; start += batchSize) {
    const where = {
      id: { in: found.slice(start, start + batchSize).map((row) => row.id) },
    };
    yield kind === "sales" ? await loadSales(where) : await loadExpenses(where);
  }
}

export function reportDownload(kind: ReportKind, params: SearchParams) {
  const sales = kind === "sales";
  return csvDownload(
    kind,
    [
      "Day",
      "Recorded at",
      ...(sales ? ["Customer", "Order", "Details"] : ["Spent on"]),
      sales ? "Paid by" : "Paid from",
      "Amount",
      // Kept apart, so adding up the Amount column gives the right total.
      "Cancelled amount",
      "Cancelled because",
      "Recorded by",
    ],
    reportBatches(kind, readReportFilters(params)),
    (row) => [
      row.date,
      row.time,
      ...(sales ? [row.title, row.orderCode, row.details] : [row.title]),
      row.method,
      String(row.voided ? 0 : row.amount),
      row.voided ? String(row.amount) : "",
      row.voided?.reason ?? "",
      row.recordedBy,
    ]
  );
}
