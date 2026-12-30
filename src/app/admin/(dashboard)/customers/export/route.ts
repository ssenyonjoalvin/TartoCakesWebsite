import { getAdminSession } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";
import { customerStatusLabels } from "@/lib/admin-customer-types";
import { customerBatches, parseCustomerFilter } from "@/lib/admin-customers";
import { searchParam, textParam } from "@/lib/admin-table-query";
import { csvDownload } from "@/lib/csv";

const HEADER = [
  "Customer ID",
  "Name",
  "Email",
  "Phone",
  "Orders",
  "Last Inquiry",
  "Status",
];

export async function GET(request: Request) {
  // A layout does not protect a route handler, so it checks for itself.
  const session = await getAdminSession();
  if (!session) return new Response("Please sign in.", { status: 401 });
  if (!canAccess(session, "customers.view")) {
    return new Response("You do not have access to this.", { status: 403 });
  }

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const batches = customerBatches(
    parseCustomerFilter(textParam(params, "status")),
    searchParam(params)
  );

  return csvDownload("customers", HEADER, batches, (row) => [
    row.code,
    row.name,
    row.email,
    row.phone,
    String(row.orderCount),
    row.lastInquiry,
    customerStatusLabels[row.status],
  ]);
}
