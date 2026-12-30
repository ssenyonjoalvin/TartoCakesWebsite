"use client";

import { useState } from "react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import NotificationRecord, { useNotificationHighlight } from "@/components/admin/NotificationRecord";
import AdminTable, { recordLink, StatusBadge, toneClasses, type Tone } from "@/components/admin/table/AdminTable";
import FilterTabs from "@/components/admin/table/FilterTabs";
import RowMenu, { type RowAction } from "@/components/admin/table/RowMenu";
import TablePagination from "@/components/admin/TablePagination";
import { tableQuery, useServerTable } from "@/components/admin/useServerTable";
import { AmountField, MoneyForm } from "@/components/admin/accounting/fields";
import { updateAgreedPrice, updateOrderStatus } from "@/app/admin/(dashboard)/orders/actions";
import { formatPrice } from "@/data/cakes";
import {
  orderStatusLabels as statusLabels,
  type OrderFilter,
  type OrderRow,
  type OrderUiStatus,
} from "@/lib/admin-order-types";
import type { PageInfo } from "@/lib/admin-table-query";

type Props = {
  recordId?: string;
  orders: OrderRow[];
  pagination: PageInfo;
  filter: OrderFilter;
  search: string;
  counts: Record<OrderFilter, number>;
  stats: {
    newInquiries: number;
    newToday: number;
    pendingQuotes: number;
    fulfilledMonth: number;
  };
};

const statusFilters = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "responded", label: "Responded" },
  { id: "fulfilled", label: "Fulfilled" },
] as const;

const statusTones: Record<OrderUiStatus, Tone> = {
  new: "wait",
  responded: "info",
  fulfilled: "good",
  cancelled: "bad",
};

const occasionStyles: Record<OrderRow["occasionTone"], string> = {
  wedding: "bg-[#F8E9B8] text-[#7A5A12]",
  birthday: "bg-[#E8EEF6] text-[#4A5F7A]",
  corporate: "bg-[#EBEBEB] text-[#555]",
  anniversary: "bg-[#F0E8F0] text-[#6A4A6A]",
  custom: "bg-[#F5F0E8] text-[#6A5A40]",
};

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function OccasionIcon({ tone }: { tone: OrderRow["occasionTone"] }) {
  const className = "h-3.5 w-3.5 fill-none stroke-current stroke-2";
  if (tone === "wedding") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <circle cx="9" cy="12" r="3" />
        <circle cx="15" cy="12" r="3" />
      </svg>
    );
  }
  if (tone === "birthday") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <path d="M4 14h16v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5Z" />
        <path d="M8 14V9h8v5" />
        <path d="M12 9V6" />
      </svg>
    );
  }
  if (tone === "corporate") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <path d="M4 20V8l8-4 8 4v12" />
        <path d="M9 20v-6h6v6" />
      </svg>
    );
  }
  if (tone === "anniversary") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 4v16M8 8h8M7 12h10M9 16h6" />
    </svg>
  );
}

function orderActions(order: OrderRow, onView: () => void): RowAction[] {
  const mark = (label: string, status: string): RowAction => ({
    label,
    action: updateOrderStatus,
    fields: { id: order.id, status },
  });
  return [
    { label: "View details", onSelect: onView },
    ...(order.status === "new" ? [mark("Mark responded", "CONTACTED")] : []),
    ...(order.status !== "fulfilled" ? [mark("Mark fulfilled", "COMPLETED")] : []),
    ...(order.status !== "new" ? [mark("Mark as new", "NEW")] : []),
  ];
}

export default function OrderManager({
  orders,
  pagination,
  filter,
  search,
  counts,
  stats,
  recordId,
}: Props) {
  const highlightedId = useNotificationHighlight(recordId);
  const { pending, setFilter, setPage } = useServerTable(filter, search);
  const [opened, setSelected] = useState<OrderRow | null>(null);
  // Prefer the fresh row, so a saved price shows without closing the dialog.
  const selected = opened && (orders.find((order) => order.id === opened.id) ?? opened);
  return (
    <div>
      <NotificationRecord recordId={recordId} />
      <AdminPageHeader
        title="Order Management"
        description="Manage incoming requests and custom cake quotes."
        actions={
          // A plain link: the server builds the file from every matching order.
          <a
            href={`/admin/orders/export${tableQuery({ filter, search })}`}
            download
            className="inline-flex items-center gap-2 rounded-xl border border-[#E0E0E0] bg-white px-4 py-2.5 text-sm font-semibold text-[#333] transition hover:bg-[#F7F7F7]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2" aria-hidden>
              <path d="M12 4v10" />
              <path d="m8 10 4 4 4-4" />
              <path d="M5 18h14" />
            </svg>
            Export
          </a>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#9A9A9A]">
                New Inquiries
              </p>
              <p className="mt-2 text-3xl font-bold text-[#2B2B2B]">
                {stats.newInquiries}
              </p>
              {stats.newToday > 0 ? (
                <p className="mt-1 text-xs font-semibold text-tarto-red">
                  +{stats.newToday} today
                </p>
              ) : (
                <p className="mt-1 text-xs text-[#999]">No new today</p>
              )}
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBEAEA] text-tarto-red">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2" aria-hidden>
                <path d="M4 6h16v12H4z" />
                <path d="m4 7 8 6 8-6" />
              </svg>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#9A9A9A]">
                Pending Quotes
              </p>
              <p className="mt-2 text-3xl font-bold text-[#2B2B2B]">
                {stats.pendingQuotes}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8E9B8] text-[#9A7A20]">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2" aria-hidden>
                <path d="M8 4h8v16H8z" />
                <path d="M10 8h4M10 12h4M10 16h3" />
              </svg>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#9A9A9A]">
                Fulfilled (Month)
              </p>
              <p className="mt-2 text-3xl font-bold text-[#2B2B2B]">
                {stats.fulfilledMonth}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3E0A8] text-[#8A6A18]">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2" aria-hidden>
                <circle cx="12" cy="12" r="8" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
          </div>
        </div>

      </div>

      <div className="mt-6">
        <FilterTabs
          label="Filter by status"
          items={statusFilters.map((item) => ({ ...item, count: counts[item.id] }))}
          active={filter}
          onChange={setFilter}
        />
      </div>

      <AdminTable
        busy={pending}
        headings={["Order", "Customer", "Contact", "Occasion", "Needed by", "Received", { label: "Actions", hidden: true }]}
        empty={
          pagination.total === 0
            ? search
              ? "No orders match this search."
              : "No orders in this filter yet."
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
            label="orders"
          />
        }
      >
        {orders.map((order) => (
          <tr
            key={order.id}
            id={`record-${order.id}`}
            tabIndex={-1}
            aria-label={order.id === recordId ? "Record selected from notification" : undefined}
            className={`scroll-mt-24 outline-2 -outline-offset-2 transition-[background-color,outline-color] duration-700 motion-reduce:transition-none ${order.id === highlightedId ? "bg-amber-100 outline-amber-500" : "outline-transparent"}`}
          >
            <td className="whitespace-nowrap">
              <button type="button" onClick={() => setSelected(order)} aria-label={`View ${order.code}`} className={`mr-2.5 ${recordLink}`}>
                {order.code}
              </button>
              <StatusBadge tone={statusTones[order.status]}>{statusLabels[order.status]}</StatusBadge>
            </td>
            <td className="min-w-32 font-semibold text-[#2B2B2B]">{order.name}</td>
            <td>{order.email || order.phone}</td>
            <td className="whitespace-nowrap">{order.occasion}</td>
            <td className="whitespace-nowrap">{order.eventDateLabel ?? "—"}</td>
            <td className="whitespace-nowrap">{order.dateLabel}</td>
            <td>
              <RowMenu label={order.code} actions={orderActions(order, () => setSelected(order))} />
            </td>
          </tr>
        ))}
      </AdminTable>

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1a1a]/45 p-4 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-detail-title"
            className="flex max-h-[min(90vh,calc(100dvh-2rem))] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-[0_24px_80px_rgba(0,0,0,0.22)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative shrink-0 overflow-hidden border-b border-[#F0F0F0] bg-[linear-gradient(135deg,#FFF8F8_0%,#FFFFFF_55%,#FFF9EF_100%)] px-6 pb-5 pt-6">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute right-4 top-4 rounded-full p-2 text-[#888] transition hover:bg-white/80 hover:text-[#333]"
                aria-label="Close"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>

              <div className="flex items-start gap-4 pr-10">
                <div
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-white shadow-sm ${selected.avatarTone}`}
                >
                  {initials(selected.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-[11px] font-semibold tracking-wide text-[#999]">
                      {selected.code}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        toneClasses[statusTones[selected.status]]
                      }`}
                    >
                      {statusLabels[selected.status]}
                    </span>
                  </div>
                  <h2
                    id="order-detail-title"
                    className="mt-1 truncate text-2xl font-bold tracking-tight text-[#2B2B2B]"
                  >
                    {selected.name}
                  </h2>
                  <p className="mt-1 text-sm text-[#777]">{selected.dateLabel}</p>
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                  Contact
                </h3>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {selected.email ? <a
                    href={`mailto:${selected.email}`}
                    className="flex items-start gap-3 rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA] px-3.5 py-3 transition hover:border-[#E8D0D0] hover:bg-[#FFF8F8]"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-tarto-red shadow-sm">
                      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2" aria-hidden>
                        <path d="M4 6h16v12H4z" />
                        <path d="m4 7 8 6 8-6" />
                      </svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#999]">
                        Email
                      </span>
                      <span className="mt-0.5 block truncate text-sm font-medium text-[#2B2B2B]">
                        {selected.email}
                      </span>
                    </span>
                  </a> : null}
                  <a
                    href={`tel:${selected.phone}`}
                    className="flex items-start gap-3 rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA] px-3.5 py-3 transition hover:border-[#E8D0D0] hover:bg-[#FFF8F8]"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-tarto-red shadow-sm">
                      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2" aria-hidden>
                        <path d="M6.5 4h3l1.5 4-2 1.5a12 12 0 0 0 5.5 5.5L16 13l4 1.5v3A2 2 0 0 1 18 19.5 14.5 14.5 0 0 1 4.5 6 2 2 0 0 1 6.5 4Z" />
                      </svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#999]">
                        Phone
                      </span>
                      <span className="mt-0.5 block truncate text-sm font-medium text-[#2B2B2B]">
                        {selected.phone}
                      </span>
                    </span>
                  </a>
                </div>
              </section>

              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                  Order details
                </h3>
                <div className="mt-2.5 rounded-2xl border border-[#F0F0F0] bg-white p-4">
                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                        occasionStyles[selected.occasionTone]
                      }`}
                    >
                      <OccasionIcon tone={selected.occasionTone} />
                      {selected.occasion}
                    </span>
                    {selected.cakeName ? (
                      <span className="inline-flex items-center rounded-full bg-[#F5F5F5] px-3 py-1.5 text-xs font-semibold text-[#444]">
                        {selected.cakeName}
                      </span>
                    ) : null}
                    {selected.size ? (
                      <span className="inline-flex items-center rounded-full bg-[#F5F5F5] px-3 py-1.5 text-xs font-semibold text-[#444]">
                        {selected.size}
                      </span>
                    ) : null}
                    {selected.flavor ? (
                      <span className="inline-flex items-center rounded-full bg-[#F5F5F5] px-3 py-1.5 text-xs font-semibold text-[#444]">
                        {selected.flavor}
                      </span>
                    ) : null}
                    {selected.eventDateLabel ? (
                      <span className="inline-flex items-center rounded-full bg-[#FFF3E8] px-3 py-1.5 text-xs font-semibold text-[#8A4A12]">
                        Needed {selected.eventDateLabel}
                      </span>
                    ) : null}
                    {selected.delivery ? (
                      <span className="inline-flex items-center rounded-full bg-[#EEF3FB] px-3 py-1.5 text-xs font-semibold text-[#2F4B7C]">
                        {selected.delivery}
                      </span>
                    ) : null}
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                  Payment
                </h3>
                <div className="mt-2.5 rounded-2xl border border-[#F0F0F0] bg-white p-4 text-sm text-[#444]">
                  {selected.agreedPrice === null ? (
                    <p>No price agreed yet.</p>
                  ) : (
                    <p>
                      Agreed {formatPrice(selected.agreedPrice)} · Paid {formatPrice(selected.paid)} ·{" "}
                      <strong>Balance {formatPrice(selected.agreedPrice - selected.paid)}</strong>
                    </p>
                  )}
                  <details className="mt-2">
                    <summary className="cursor-pointer font-semibold text-tarto-red">
                      {selected.agreedPrice === null ? "Set the price" : "Change the price"}
                    </summary>
                    <MoneyForm key={`${selected.id}-${selected.agreedPrice}`} action={updateAgreedPrice} submitLabel="Save price">
                      <input type="hidden" name="id" value={selected.id} />
                      <AmountField
                        name="agreedPrice"
                        label="Price agreed with the customer (UGX)"
                        defaultValue={selected.agreedPrice ?? undefined}
                      />
                    </MoneyForm>
                  </details>
                </div>
              </section>

              {selected.design ? (
                <section>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                    Design requested
                  </h3>
                  <div className="mt-2.5 rounded-2xl border border-[#F3E8D8] bg-[#FFFBF4] px-4 py-3.5">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#3A3A3A]">
                      {selected.design}
                    </p>
                  </div>
                </section>
              ) : null}

              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                  Words on the cake
                </h3>
                <div className="mt-2.5 rounded-2xl border border-[#F3E8D8] bg-[#FFFBF4] px-4 py-3.5">
                  <p className="text-sm leading-relaxed text-[#3A3A3A]">
                    {selected.message
                      ? `“${selected.message}”`
                      : "No inscription requested."}
                  </p>
                </div>
              </section>

              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                  Comments for the team
                </h3>
                <div className="mt-2.5 rounded-2xl border border-[#F3E8D8] bg-[#FFFBF4] px-4 py-3.5">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#3A3A3A]">
                    {selected.notes || "No extra comments."}
                  </p>
                </div>
              </section>

              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                  Cake photos from customer
                </h3>
                {selected.referenceImages.length > 0 ? (
                  <div
                    className={`mt-2.5 grid gap-2.5 ${
                      selected.referenceImages.length === 1
                        ? "grid-cols-1"
                        : "grid-cols-2"
                    }`}
                  >
                    {selected.referenceImages.map((src) => (
                      <a
                        key={src}
                        href={src}
                        target="_blank"
                        rel="noreferrer"
                        className="overflow-hidden rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt="Customer cake reference"
                          className="h-32 w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2.5 rounded-2xl border border-dashed border-[#E8E8E8] bg-[#FAFAFA] px-4 py-3.5 text-sm text-[#888]">
                    No reference photos attached.
                  </p>
                )}
              </section>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#F0F0F0] bg-[#FAFAFA] px-6 py-4">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#666] transition hover:bg-white hover:text-[#333]"
              >
                Close
              </button>
              <div className="flex flex-wrap gap-2">
                {selected.status === "new" ? (
                  <form action={updateOrderStatus}>
                    <input type="hidden" name="id" value={selected.id} />
                    <input type="hidden" name="status" value="CONTACTED" />
                    <button
                      type="submit"
                      className="rounded-xl border border-[#E0E0E0] bg-white px-4 py-2.5 text-sm font-semibold text-[#333] transition hover:bg-[#F7F7F7]"
                    >
                      Mark responded
                    </button>
                  </form>
                ) : null}
                {selected.status !== "fulfilled" ? (
                  <form action={updateOrderStatus}>
                    <input type="hidden" name="id" value={selected.id} />
                    <input type="hidden" name="status" value="COMPLETED" />
                    <button
                      type="submit"
                      className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white transition hover:bg-tarto-red/90"
                    >
                      Mark fulfilled
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
