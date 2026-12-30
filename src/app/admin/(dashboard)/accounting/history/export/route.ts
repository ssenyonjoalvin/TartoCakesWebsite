import type { MethodTotal } from "@/lib/accounting";
import { closedDayBatches } from "@/lib/accounting-view";
import { getAdminSession } from "@/lib/auth";
import { csvDownload } from "@/lib/csv";
import { canAccess } from "@/lib/permissions";

const HEADER = [
  "Date",
  "Opening cash",
  "Sales",
  "Total sales",
  "Cashier expenses",
  "Other expenses",
  "Sales not held by cashier",
  "Expected cash",
  "Counted cash",
  "Difference",
  "Sales by method",
  "Note",
  "Closed by",
];

export async function GET() {
  // A layout does not protect a route handler, so it checks for itself.
  const session = await getAdminSession();
  if (!session) return new Response("Please sign in.", { status: 401 });
  if (!canAccess(session, "accounting.reports")) {
    return new Response("You do not have access to this.", { status: 403 });
  }

  return csvDownload("daily-cash", HEADER, closedDayBatches(), (day) => [
    day.date,
    ...[
      day.openingCash,
      day.sales ?? 0,
      day.openingCash + (day.sales ?? 0),
      day.cashierExpenses ?? 0,
      day.otherExpenses ?? 0,
      day.salesNotHeld ?? 0,
      day.expectedCash ?? 0,
      day.countedCash ?? 0,
      (day.countedCash ?? 0) - (day.expectedCash ?? 0),
    ].map(String),
    ((day.salesByMethod ?? []) as MethodTotal[])
      .map((method) => `${method.name}: ${method.total}`)
      .join("; "),
    day.note ?? "",
    day.closedByName ?? "",
  ]);
}
