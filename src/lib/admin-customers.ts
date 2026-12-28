import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { pageInfo, type PageInfo } from "@/lib/admin-table-query";
import type { CustomerFilter, CustomerRow } from "@/lib/admin-customer-types";

const HISTORY_LIMIT = 20;

const tones = ["bg-[#C45C26]", "bg-[#5B6B8C]", "bg-tarto-red", "bg-[#6B8F71]"];

export function parseCustomerFilter(value: string): CustomerFilter {
  return value === "quote" || value === "newsletter" || value === "active"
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
  return "newsletter";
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
  if (filter === "newsletter") {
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

export async function getCustomersPage(
  filter: CustomerFilter,
  search: string,
  requestedPage: number
): Promise<{ customers: CustomerRow[]; pagination: PageInfo }> {
  // Prisma cannot sort or filter by "the latest order of each customer", so
  // this part is SQL. Every value from the address is passed as a parameter.
  const matching = Prisma.sql`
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

  const [{ total }] = await prisma.$queryRaw<{ total: bigint }[]>`
    SELECT COUNT(*) AS total ${matching}`;
  const { skip, take, ...pagination } = pageInfo(Number(total), requestedPage);

  const ids = (
    await prisma.$queryRaw<{ id: string }[]>`
      SELECT c.id ${matching}
      ORDER BY COALESCE(latest.createdAt, c.createdAt) DESC, c.id DESC
      LIMIT ${take} OFFSET ${skip}`
  ).map((row) => row.id);

  const records = await prisma.customer.findMany({
    where: { id: { in: ids } },
    include: {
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

  const customers = ids.flatMap((id, index): CustomerRow[] => {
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

  return { customers, pagination };
}
