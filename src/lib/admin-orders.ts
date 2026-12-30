import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requestItemsSummary } from "@/lib/request-basket";
import { pageInfo, type PageInfo } from "@/lib/admin-table-query";
import { TABLE_PAGE_SIZE } from "@/lib/table-pagination";
import type { OrderFilter, OrderRow, OrderUiStatus } from "@/lib/admin-order-types";

const tones = [
  "bg-[#C45C26]",
  "bg-[#5B6B8C]",
  "bg-tarto-red",
  "bg-[#6B8F71]",
  "bg-[#8B6B4A]",
];

const include = {
  cake: { select: { name: true } },
  customer: { select: { name: true, email: true, phone: true } },
  occasion: { select: { name: true, slug: true } },
  items: { orderBy: { position: "asc" } },
  payments: { where: { voidedAt: null }, select: { amount: true } },
} satisfies Prisma.CakeOrderInclude;

type OrderRecord = Prisma.CakeOrderGetPayload<{ include: typeof include }>;

// The id settles ties, so an order never appears on two pages or on none.
const newestFirst = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.CakeOrderOrderByWithRelationInput[];

export function parseOrderFilter(value: string): OrderFilter {
  return value === "new" || value === "responded" || value === "fulfilled"
    ? value
    : "all";
}

function statusWhere(filter: OrderFilter): Prisma.CakeOrderWhereInput {
  if (filter === "new") return { status: "NEW" };
  if (filter === "fulfilled") return { status: "COMPLETED" };
  if (filter === "responded") {
    return { status: { in: ["CONTACTED", "QUOTED", "CONFIRMED"] } };
  }
  return {};
}

/** How many orders each tab would show for this search. */
export async function countOrdersByFilter(
  search: string
): Promise<Record<OrderFilter, number>> {
  const groups = await prisma.cakeOrder.groupBy({
    by: ["status"],
    where: orderWhere("all", search),
    _count: { _all: true },
  });
  const count = (...statuses: string[]) =>
    groups.reduce(
      (sum, group) =>
        statuses.length === 0 || statuses.includes(group.status)
          ? sum + group._count._all
          : sum,
      0
    );
  return {
    all: count(),
    new: count("NEW"),
    responded: count("CONTACTED", "QUOTED", "CONFIRMED"),
    fulfilled: count("COMPLETED"),
  };
}

export function orderWhere(
  filter: OrderFilter,
  search: string
): Prisma.CakeOrderWhereInput {
  if (!search) return statusWhere(filter);

  const contains = { contains: search };
  // Order codes such as #INQ-4F2A end with the last four characters of the id.
  const code = search.replace(/^#?(INQ|ORD)?-?/i, "");

  return {
    ...statusWhere(filter),
    OR: [
      { name: contains },
      { email: contains },
      { phone: contains },
      { cakeName: contains },
      { message: contains },
      { notes: contains },
      { occasionOther: contains },
      { occasion: { name: contains } },
      { items: { some: { cakeName: contains } } },
      ...(/^[a-z0-9]{2,4}$/i.test(code)
        ? [{ id: { endsWith: code.toLowerCase() } }]
        : []),
    ],
  };
}

function mapUiStatus(status: string): OrderUiStatus {
  if (status === "NEW") return "new";
  if (status === "COMPLETED") return "fulfilled";
  if (status === "CANCELLED") return "cancelled";
  return "responded";
}

function occasionToneFromLabel(label: string): OrderRow["occasionTone"] {
  const value = label.toLowerCase();
  if (value.includes("wedding")) return "wedding";
  if (value.includes("birthday") || value.includes("princess")) {
    return "birthday";
  }
  if (value.includes("corporate") || value.includes("office")) {
    return "corporate";
  }
  if (value.includes("annivers") || value.includes("romantic")) {
    return "anniversary";
  }
  return "custom";
}

export function orderCode(id: string, status: string) {
  const suffix = id.replace(/\W/g, "").slice(-4).toUpperCase();
  if (status === "NEW" || status === "CONTACTED") return `#INQ-${suffix}`;
  return `#ORD-${suffix}`;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === "string" && item.length > 0
  );
}

function toOrderRow(row: OrderRecord, index: number): OrderRow {
  const occasion = row.occasionOther?.trim() || row.occasion?.name || (row.atCounter ? "Walk-in" : "Custom");

  return {
    id: row.id,
    code: orderCode(row.id, row.status),
    name: row.name || row.customer?.name || "",
    email: row.email || row.customer?.email || "",
    phone: row.phone || row.customer?.phone || "",
    dateLabel: row.createdAt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
    eventDateLabel: row.eventDate
      ? row.eventDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null,
    occasion,
    occasionTone: occasionToneFromLabel(
      `${occasion} ${row.occasion?.slug ?? ""}`
    ),
    status: mapUiStatus(row.status),
    agreedPrice: row.agreedPrice,
    paid: row.payments.reduce((total, payment) => total + payment.amount, 0),
    message: row.message,
    notes: [
      row.items.length ? requestItemsSummary(row.items) : "",
      row.notes,
    ]
      .filter(Boolean)
      .join("\n"),
    cakeName:
      row.items.length > 1
        ? `${row.items[0].cakeName} + ${row.items.length - 1} more selections`
        : row.cakeName ?? row.cake?.name ?? null,
    size: row.size,
    flavor: row.flavor,
    design: row.design ?? "",
    delivery:
      row.deliveryMethod === "pickup"
        ? "Pickup"
        : row.deliveryMethod === "delivery"
          ? `Delivery: ${row.deliveryLocation ?? "location not given"}`
          : null,
    referenceImages: asStringArray(row.referenceImages),
    avatarTone: tones[index % tones.length],
  };
}

/** The page of the full list that holds this order, for notification links. */
export async function findOrderPage(id: string) {
  const order = await prisma.cakeOrder.findUnique({
    where: { id },
    select: { createdAt: true },
  });
  if (!order) return 1;
  const before = await prisma.cakeOrder.count({
    where: {
      OR: [
        { createdAt: { gt: order.createdAt } },
        { createdAt: order.createdAt, id: { gt: id } },
      ],
    },
  });
  return Math.floor(before / TABLE_PAGE_SIZE) + 1;
}

export async function getOrdersPage(
  filter: OrderFilter,
  search: string,
  requestedPage: number
): Promise<{ orders: OrderRow[]; pagination: PageInfo }> {
  const where = orderWhere(filter, search);
  const { skip, take, ...pagination } = pageInfo(
    await prisma.cakeOrder.count({ where }),
    requestedPage
  );
  const rows = await prisma.cakeOrder.findMany({
    where,
    orderBy: newestFirst,
    include,
    skip,
    take,
  });
  return { orders: rows.map(toOrderRow), pagination };
}

/** Every matching order in small batches, so an export never loads them all. */
export async function* orderBatches(
  filter: OrderFilter,
  search: string,
  batchSize = 200
) {
  const where = orderWhere(filter, search);
  let lastId: string | undefined;
  while (true) {
    const rows: OrderRecord[] = await prisma.cakeOrder.findMany({
      where,
      orderBy: newestFirst,
      include,
      take: batchSize,
      ...(lastId ? { cursor: { id: lastId }, skip: 1 } : {}),
    });
    if (rows.length > 0) yield rows.map(toOrderRow);
    if (rows.length < batchSize) return;
    lastId = rows[rows.length - 1].id;
  }
}
