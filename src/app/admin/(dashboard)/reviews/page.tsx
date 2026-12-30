import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import ReviewManager, {
  type ReviewFilter,
  type ReviewRow,
} from "@/components/admin/ReviewManager";
import { requireAdminSession } from "@/lib/auth";
import {
  pageInfo,
  pageParam,
  searchParam,
  textParam,
  type SearchParams,
} from "@/lib/admin-table-query";
import { TABLE_PAGE_SIZE } from "@/lib/table-pagination";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review Management" };

const tones = [
  "bg-[#C45C26]",
  "bg-[#5B6B8C]",
  "bg-tarto-red",
  "bg-[#6B8F71]",
  "bg-[#8B6B4A]",
];

function parseFilter(value: string): ReviewFilter {
  return value === "PENDING" || value === "APPROVED" || value === "HIDDEN"
    ? value
    : "all";
}

function reviewWhere(filter: ReviewFilter, search: string): Prisma.CakeReviewWhereInput {
  const status = filter === "all" ? {} : { status: filter };
  if (!search) return status;
  const contains = { contains: search };
  return {
    ...status,
    OR: [
      { name: contains },
      { email: contains },
      { comment: contains },
      { cake: { name: contains } },
      ...(/^[1-5]$/.test(search) ? [{ rating: Number(search) }] : []),
    ],
  };
}

/** The page of the full list that holds this review, for notification links. */
async function findReviewPage(id: string) {
  const review = await prisma.cakeReview.findUnique({
    where: { id },
    select: { createdAt: true },
  });
  if (!review) return 1;
  const before = await prisma.cakeReview.count({
    where: {
      OR: [
        { createdAt: { gt: review.createdAt } },
        { createdAt: review.createdAt, id: { gt: id } },
      ],
    },
  });
  return Math.floor(before / TABLE_PAGE_SIZE) + 1;
}

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdminSession("reviews.manage");

  const params = await searchParams;
  const recordId = textParam(params, "record") || undefined;
  const filter = parseFilter(textParam(params, "status"));
  const search = searchParam(params);

  async function loadReviews() {
    const where = reviewWhere(filter, search);
    const [total, requestedPage] = await Promise.all([
      prisma.cakeReview.count({ where }),
      pageParam(params) ??
        (recordId && filter === "all" && !search ? findReviewPage(recordId) : 1),
    ]);
    const { skip, take, ...pagination } = pageInfo(total, requestedPage);
    const rows = await prisma.cakeReview.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: { cake: { select: { name: true, slug: true } } },
      skip,
      take,
    });
    return { rows, pagination };
  }

  /** How many reviews each tab would show for this search. */
  async function countByFilter(): Promise<Record<ReviewFilter, number>> {
    const groups = await prisma.cakeReview.groupBy({
      by: ["status"],
      where: reviewWhere("all", search),
      _count: { _all: true },
    });
    const counts = { all: 0, PENDING: 0, APPROVED: 0, HIDDEN: 0 };
    for (const { status, _count } of groups) {
      counts[status] = _count._all;
      counts.all += _count._all;
    }
    return counts;
  }

  const [{ rows, pagination }, counts, pending, approved, hidden] = await Promise.all([
    loadReviews(),
    countByFilter(),
    prisma.cakeReview.count({ where: { status: "PENDING" } }),
    prisma.cakeReview.count({ where: { status: "APPROVED" } }),
    prisma.cakeReview.count({ where: { status: "HIDDEN" } }),
  ]);

  const reviews: ReviewRow[] = rows.map((row, index) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    rating: row.rating,
    comment: row.comment,
    status: row.status,
    cakeName: row.cake.name,
    cakeSlug: row.cake.slug,
    dateLabel: row.createdAt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
    avatarTone: tones[index % tones.length],
  }));

  return (
    <ReviewManager
      key={`${recordId ?? ""}:${textParam(params, "visit")}`}
      recordId={recordId}
      reviews={reviews}
      pagination={pagination}
      filter={filter}
      search={search}
      counts={counts}
      stats={{ pending, approved, hidden }}
    />
  );
}
