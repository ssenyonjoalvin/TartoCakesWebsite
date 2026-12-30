import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import OrderManager from "@/components/admin/OrderManager";
import { requireAdminSession } from "@/lib/auth";
import { countOrdersByFilter, findOrderPage, getOrdersPage, parseOrderFilter } from "@/lib/admin-orders";
import {
  pageParam,
  searchParam,
  textParam,
  type SearchParams,
} from "@/lib/admin-table-query";

export const metadata: Metadata = { title: "Order Management" };

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function startOfMonth() {
  const date = new Date();
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdminSession("orders.manage");

  const params = await searchParams;
  const recordId = textParam(params, "record") || undefined;
  const filter = parseOrderFilter(textParam(params, "status"));
  const search = searchParam(params);

  async function loadOrders() {
    // A notification link opens the page that holds its order.
    const page =
      pageParam(params) ??
      (recordId && filter === "all" && !search ? await findOrderPage(recordId) : 1);
    return getOrdersPage(filter, search, page);
  }

  const [{ orders, pagination }, counts, newInquiries, newToday, pendingQuotes, fulfilledMonth] =
    await Promise.all([
      loadOrders(),
      countOrdersByFilter(search),
      prisma.cakeOrder.count({ where: { status: "NEW" } }),
      prisma.cakeOrder.count({
        where: { status: "NEW", createdAt: { gte: startOfToday() } },
      }),
      prisma.cakeOrder.count({
        where: {
          status: { in: ["CONTACTED", "QUOTED", "CONFIRMED"] },
        },
      }),
      prisma.cakeOrder.count({
        where: {
          status: "COMPLETED",
          updatedAt: { gte: startOfMonth() },
        },
      }),
    ]);

  return (
    <OrderManager
      key={`${recordId ?? ""}:${textParam(params, "visit")}`}
      recordId={recordId}
      orders={orders}
      pagination={pagination}
      filter={filter}
      search={search}
      counts={counts}
      stats={{
        newInquiries,
        newToday,
        pendingQuotes,
        fulfilledMonth,
      }}
    />
  );
}
