"use client";

import AdminPageHeader from "@/components/admin/AdminPageHeader";
import NotificationRecord, { useNotificationHighlight } from "@/components/admin/NotificationRecord";
import AdminTable, { StatusBadge, subText, type Tone } from "@/components/admin/table/AdminTable";
import FilterTabs from "@/components/admin/table/FilterTabs";
import RowMenu from "@/components/admin/table/RowMenu";
import TablePagination from "@/components/admin/TablePagination";
import { useServerTable } from "@/components/admin/useServerTable";
import {
  deleteReview,
  updateReviewStatus,
} from "@/app/admin/(dashboard)/reviews/actions";
import type { PageInfo } from "@/lib/admin-table-query";
import type { ReviewStatus } from "@/generated/prisma/client";

export type ReviewRow = {
  id: string;
  name: string;
  email: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  cakeName: string;
  cakeSlug: string;
  dateLabel: string;
  avatarTone: string;
};

export type ReviewFilter = "all" | ReviewStatus;

type Props = {
  recordId?: string;
  reviews: ReviewRow[];
  pagination: PageInfo;
  filter: ReviewFilter;
  search: string;
  counts: Record<ReviewFilter, number>;
  stats: {
    pending: number;
    approved: number;
    hidden: number;
  };
};

const filters = [
  { id: "all", label: "All" },
  { id: "PENDING", label: "Pending" },
  { id: "APPROVED", label: "Approved" },
  { id: "HIDDEN", label: "Hidden" },
] as const;

const statusTones: Record<ReviewStatus, Tone> = {
  PENDING: "wait",
  APPROVED: "good",
  HIDDEN: "muted",
};

const statusLabels: Record<ReviewStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  HIDDEN: "Hidden",
};

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex text-tarto-orange" aria-label={`${value} stars`}>
      {"★".repeat(value)}
      <span className="text-[#DDD]">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export default function ReviewManager({
  reviews,
  pagination,
  filter,
  search,
  counts,
  stats,
  recordId,
}: Props) {
  const highlightedId = useNotificationHighlight(recordId);
  const { pending, setFilter, setPage } = useServerTable(filter, search);

  return (
    <div>
      <NotificationRecord recordId={recordId} />
      <AdminPageHeader
        title="Cake Reviews"
        description="Approve customer reviews before they appear on cake pages"
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#9A9A9A]">
            Pending
          </p>
          <p className="mt-1 text-2xl font-bold text-tarto-red">{stats.pending}</p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#9A9A9A]">
            Approved
          </p>
          <p className="mt-1 text-2xl font-bold text-[#2B2B2B]">{stats.approved}</p>
        </div>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#9A9A9A]">
            Hidden
          </p>
          <p className="mt-1 text-2xl font-bold text-[#2B2B2B]">{stats.hidden}</p>
        </div>
      </div>

      <div className="mt-6">
        <FilterTabs
          label="Filter reviews"
          items={filters.map((item) => ({ ...item, count: counts[item.id] }))}
          active={filter}
          onChange={setFilter}
        />
      </div>

      <AdminTable
        busy={pending}
        headings={["Customer", "Cake", "Review", "Received", { label: "Actions", hidden: true }]}
        empty={
          pagination.total === 0
            ? search
              ? "No reviews match this search."
              : filter === "all"
                ? "No reviews yet. New customer reviews will show here as Pending until you approve them."
                : "No reviews in this filter yet."
            : null
        }
        footer={
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            onPageChange={setPage}
            label="reviews"
          />
        }
      >
        {reviews.map((review) => (
          <tr
            key={review.id}
            id={`record-${review.id}`}
            tabIndex={-1}
            aria-label={review.id === recordId ? "Record selected from notification" : undefined}
            className={`scroll-mt-24 align-top outline-2 -outline-offset-2 transition-[background-color,outline-color] duration-700 motion-reduce:transition-none ${review.id === highlightedId ? "bg-amber-100 outline-amber-500" : "outline-transparent"}`}
          >
            <td className="min-w-48">
              <span className="mr-2.5 font-semibold text-[#2B2B2B]">{review.name}</span>
              <StatusBadge tone={statusTones[review.status]}>{statusLabels[review.status]}</StatusBadge>
              <p className={subText}>{review.email}</p>
            </td>
            <td className="min-w-28">{review.cakeName}</td>
            <td className="min-w-60 max-w-sm">
              <Stars value={review.rating} />
              <p>{review.comment}</p>
            </td>
            <td className="whitespace-nowrap">{review.dateLabel}</td>
            <td>
              <div className="flex items-start justify-end gap-1">
                {/* Approving is the main job here, so it stays one click away. */}
                {review.status === "PENDING" ? (
                  <form action={updateReviewStatus}>
                    <input type="hidden" name="id" value={review.id} />
                    <input type="hidden" name="status" value="APPROVED" />
                    <button type="submit" aria-label={`Approve ${review.name}'s review`} className="rounded-lg bg-tarto-red px-3 py-1.5 text-xs font-semibold text-white hover:bg-tarto-red/90">
                      Approve
                    </button>
                  </form>
                ) : null}
                <RowMenu
                  label={`${review.name}'s review`}
                  actions={[
                    ...(review.status !== "APPROVED"
                      ? [{ label: "Approve", action: updateReviewStatus, fields: { id: review.id, status: "APPROVED" } }]
                      : []),
                    ...(review.status !== "HIDDEN"
                      ? [{ label: "Hide", action: updateReviewStatus, fields: { id: review.id, status: "HIDDEN" } }]
                      : []),
                    {
                      label: "Delete",
                      danger: true,
                      action: deleteReview,
                      fields: { id: review.id },
                      confirm: `Delete ${review.name}'s review? This cannot be undone.`,
                    },
                  ]}
                />
              </div>
            </td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
