import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { pageInfo, type PageInfo } from "@/lib/admin-table-query";
import type { CustomerFilter, CustomerRow } from "@/lib/admin-customer-types";

const HISTORY_LIMIT = 20;

const tones = ["bg-[#C45C26]", "bg-[#5B6B8C]", "bg-tarto-red", "bg-[#6B8F71]"];

export function parseCustomerFilter(value: string): CustomerFilter {
  return value === "quote" || value === "inactive" || value === "active"
    ? value
    : "all";
}

/** A customer's status comes from their most recent order. */
function mapStatus(orderStatus: string | undefined): CustomerRow["status"] {
  if (orderStatus === "NEW" || orderStatus === "CONTACTED") return "quote";
  if (
    orderStatus === "QUOTED" ||
    orderStatus === "CONFIRMED" ||
    orderStatus === "COMPLETED"
  ) {
    return "active";
  }
  return "inactive";
}

function mapInquiryStatus(status: string) {
  if (status === "COMPLETED") return "Fulfilled";
  if (status === "CANCELLED") return "Cancelled";
  if (status === "NEW") return "New";
  return "In progress";
}

/** In LIKE, % and _ match anything. Escaped, they mean themselves. */
export function likePattern(search: string) {
  return `%${search.replace(/[\\%_]/g, "\\$&")}%`;
}

// Keep these groups the same as mapStatus above.
function filterSql(filter: CustomerFilter) {
  if (filter === "quote") return Prisma.sql`latest.status IN ('NEW', 'CONTACTED')`;
  if (filter === "active") {
    return Prisma.sql`latest.status IN ('QUOTED', 'CONFIRMED', 'COMPLETED')`;
  }
  if (filter === "inactive") {
    return Prisma.sql`(latest.status IS NULL OR latest.status = 'CANCELLED')`;
  }
  return Prisma.sql`1 = 1`;
}

function searchSql(search: string) {
  if (!search) return Prisma.sql`1 = 1`;
  const pattern = likePattern(search);
  // Customer codes such as #CUST-4F2A end with the last four characters of the id.
  const code = search.replace(/^#?(CUST)?-?/i, "").toLowerCase();
  const byCode = /^[a-z0-9]{2,4}$/.test(code)
    ? Prisma.sql` OR c.id LIKE ${`%${code}`}`
    : Prisma.empty;
  return Prisma.sql`(c.name LIKE ${pattern} OR c.email LIKE ${pattern} OR c.phone LIKE ${pattern}${byCode})`;
}

function shortDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function matchingSql(filter: CustomerFilter, search: string) {
  // Prisma cannot sort or filter by "the latest order of each customer", so
  // this part is SQL. Every value from the address is passed as a parameter.
  return Prisma.sql`
    FROM Customer c
    LEFT JOIN (
      SELECT customerId, status, createdAt,
        ROW_NUMBER() OVER (
          PARTITION BY customerId ORDER BY createdAt DESC, id DESC
        ) AS recency
      FROM cake_orders
      WHERE customerId IS NOT NULL
    ) latest ON latest.customerId = c.id AND latest.recency = 1
    WHERE ${filterSql(filter)} AND ${searchSql(search)}`;
}

const newestInquiryFirst = Prisma.sql`
  ORDER BY COALESCE(latest.createdAt, c.createdAt) DESC, c.id DESC`;

/** How many customers each tab would show for this search. */
export async function countCustomersByFilter(
  search: string
): Promise<Record<CustomerFilter, number>> {
  const [row] = await prisma.$queryRaw<Record<CustomerFilter, unknown>[]>`
    SELECT COUNT(*) AS \`all\`,
      SUM(${filterSql("quote")}) AS quote,
      SUM(${filterSql("active")}) AS active,
      SUM(${filterSql("inactive")}) AS inactive
    ${matchingSql("all", search)}`;
  return {
    all: Number(row.all),
    quote: Number(row.quote ?? 0),
    active: Number(row.active ?? 0),
    inactive: Number(row.inactive ?? 0),
  };
}

export async function getCustomersPage(
  filter: CustomerFilter,
  search: string,
  requestedPage: number
): Promise<{ customers: CustomerRow[]; pagination: PageInfo }> {
  const matching = matchingSql(filter, search);

  const [{ total }] = await prisma.$queryRaw<{ total: bigint }[]>`
    SELECT COUNT(*) AS total ${matching}`;
  const { skip, take, ...pagination } = pageInfo(Number(total), requestedPage);

  const ids = (
    await prisma.$queryRaw<{ id: string }[]>`
      SELECT c.id ${matching} ${newestInquiryFirst}
      LIMIT ${take} OFFSET ${skip}`
  ).map((row) => row.id);

  return { customers: await loadCustomers(ids), pagination };
}

/**
 * Every matching customer in small batches, for the export. The list of ids is
 * fixed first, so an order placed meanwhile cannot skip or repeat anyone.
 */
export async function* customerBatches(
  filter: CustomerFilter,
  search: string,
  batchSize = 200
) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT c.id ${matchingSql(filter, search)} ${newestInquiryFirst}`;
  for (let start = 0; start < rows.length; start += batchSize) {
    yield await loadCustomers(
      rows.slice(start, start + batchSize).map((row) => row.id)
    );
  }
}

/** Loads the customers with their recent orders, in the order of the ids. */
async function loadCustomers(ids: string[]): Promise<CustomerRow[]> {
  const records = await prisma.customer.findMany({
    where: { id: { in: ids } },
    include: {
      _count: { select: { orders: true } },
      orders: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: HISTORY_LIMIT,
        select: {
          id: true,
          status: true,
          createdAt: true,
          cakeName: true,
          occasionOther: true,
          occasion: { select: { name: true } },
        },
      },
    },
  });
  const byId = new Map(records.map((record) => [record.id, record]));

  return ids.flatMap((id, index): CustomerRow[] => {
    const record = byId.get(id);
    if (!record) return [];
    const latest = record.orders[0];
    return [
      {
        id: record.id,
        code: `#CUST-${record.id.slice(-4).toUpperCase()}`,
        name: record.name,
        email: record.email ?? "—",
        phone: record.phone ?? "—",
        lastInquiry: latest ? shortDate(latest.createdAt) : "—",
        status: mapStatus(latest?.status),
        avatarTone: tones[index % tones.length],
        orderCount: record._count.orders,
        inquiries: record.orders.map((order) => ({
          id: order.id,
          code: `#INQ-${order.id.slice(-4).toUpperCase()}`,
          dateLabel: shortDate(order.createdAt),
          occasion: order.occasion?.name ?? order.occasionOther ?? "Custom",
          cakeName: order.cakeName,
          statusLabel: mapInquiryStatus(order.status),
        })),
      },
    ];
  });
}
