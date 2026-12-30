import { getAdminSession } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";
import { orderStatusLabels } from "@/lib/admin-order-types";
import { orderBatches, parseOrderFilter } from "@/lib/admin-orders";
import { searchParam, textParam } from "@/lib/admin-table-query";
import { csvDownload } from "@/lib/csv";

const HEADER = [
  "Order ID",
  "Customer",
  "Email",
  "Phone",
  "Date Received",
  "Needed By",
  "Occasion",
  "Status",
  "Cake",
  "Cake wording",
  "Comments",
  "Design",
  "Delivery",
  "Reference photos",
];

export async function GET(request: Request) {
  // A layout does not protect a route handler, so it checks for itself.
  const session = await getAdminSession();
  if (!session) return new Response("Please sign in.", { status: 401 });
  if (!canAccess(session, "orders.manage")) {
    return new Response("You do not have access to this.", { status: 403 });
  }

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const batches = orderBatches(
    parseOrderFilter(textParam(params, "status")),
    searchParam(params)
  );

  return csvDownload("orders", HEADER, batches, (row) => [
    row.code,
    row.name,
    row.email,
    row.phone,
    row.dateLabel,
    row.eventDateLabel ?? "",
    row.occasion,
    orderStatusLabels[row.status],
    row.cakeName ?? "",
    row.message,
    row.notes,
    row.design,
    row.delivery ?? "",
    row.referenceImages.join(" "),
  ]);
}
