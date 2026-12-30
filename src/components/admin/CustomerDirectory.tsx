"use client";

import { useEffect, useState } from "react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminTable, { recordLink, StatusBadge, type Tone } from "@/components/admin/table/AdminTable";
import FilterTabs from "@/components/admin/table/FilterTabs";
import RowMenu, { type RowAction } from "@/components/admin/table/RowMenu";
import TablePagination from "@/components/admin/TablePagination";
import { tableQuery, useServerTable } from "@/components/admin/useServerTable";
import {
  customerStatusLabels as statusLabels,
  type CustomerFilter,
  type CustomerRow,
} from "@/lib/admin-customer-types";
import type { PageInfo } from "@/lib/admin-table-query";

const filters = [
  { id: "all", label: "All Customers" },
  { id: "quote", label: "Quote Requested" },
  { id: "inactive", label: "No active order" },
  { id: "active", label: "Past Clients" },
] as const;

const statusTones: Record<CustomerRow["status"], Tone> = {
  quote: "wait",
  inactive: "muted",
  active: "good",
};

async function copyEmail(email: string) {
  try {
    await navigator.clipboard.writeText(email);
  } catch {
    // Ignore clipboard failures.
  }
}

function customerActions(customer: CustomerRow, onHistory: () => void): RowAction[] {
  const { email, phone } = customer;
  return [
    { label: "View history", onSelect: onHistory },
    ...(email !== "—"
      ? [
          { label: "Email customer", href: `mailto:${email}` },
          { label: "Copy email", onSelect: () => void copyEmail(email) },
        ]
      : []),
    ...(phone !== "—" ? [{ label: "Call customer", href: `tel:${phone}` }] : []),
    { label: "Open inquiries", href: "/admin/orders" },
  ];
}

type Props = {
  customers: CustomerRow[];
  pagination: PageInfo;
  filter: CustomerFilter;
  search: string;
  counts: Record<CustomerFilter, number>;
};

export default function CustomerDirectory({
  customers,
  pagination,
  filter,
  search,
  counts,
}: Props) {
  const { pending, setFilter, setPage } = useServerTable(filter, search);
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  useEffect(() => {
    if (!selected) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [selected]);

  return (
    <div>
      <AdminPageHeader
        title="Customer Directory"
        description="Everyone who has asked for a cake, newest inquiry first"
        actions={
          // A plain link: the server builds the file from every matching customer.
          <a
            href={`/admin/customers/export${tableQuery({ filter, search })}`}
            download
            className="inline-flex items-center gap-2 rounded-xl border border-[#E0E0E0] bg-white px-4 py-2.5 text-sm font-semibold text-[#333] transition hover:bg-[#F7F7F7]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2" aria-hidden>
              <path d="M12 4v12M8 12l4 4 4-4" />
              <path d="M5 19h14" />
            </svg>
            Export CSV
          </a>
        }
      />

      <div className="mt-6">
        <FilterTabs
          label="Filter customers"
          items={filters.map((item) => ({ ...item, count: counts[item.id] }))}
          active={filter}
          onChange={setFilter}
        />
      </div>

      <AdminTable
        busy={pending}
        headings={["Customer", "ID", "Email", "Phone", "Last inquiry", { label: "Actions", hidden: true }]}
        empty={
          pagination.total === 0
            ? search
              ? "No customers match this search."
              : filter === "all"
                ? "No customers yet. They will show here after their first quote request."
                : "No customers in this filter yet."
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
            label="customers"
          />
        }
      >
        {customers.map((customer) => (
          <tr key={customer.id}>
            <td className="min-w-52">
              <button type="button" onClick={() => setSelected(customer)} aria-label={`View history for ${customer.name}`} className={`mr-2.5 ${recordLink}`}>
                {customer.name}
              </button>
              <StatusBadge tone={statusTones[customer.status]}>{statusLabels[customer.status]}</StatusBadge>
            </td>
            <td className="whitespace-nowrap">{customer.code}</td>
            <td>{customer.email}</td>
            <td className="whitespace-nowrap">{customer.phone}</td>
            <td className="whitespace-nowrap">{customer.lastInquiry}</td>
            <td>
              <RowMenu label={customer.name} actions={customerActions(customer, () => setSelected(customer))} />
            </td>
          </tr>
        ))}
      </AdminTable>

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div className="absolute inset-0 bg-black/40" />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-history-title"
            className="relative z-10 flex max-h-[min(90vh,calc(100dvh-2rem))] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-[0_24px_80px_rgba(0,0,0,0.22)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative shrink-0 border-b border-[#F0F0F0] px-6 pb-5 pt-6">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute right-4 top-4 rounded-full p-2 text-[#888] transition hover:bg-[#F5F5F5] hover:text-[#333]"
                aria-label="Close"
              >
                ×
              </button>
              <p className="font-mono text-[11px] font-semibold tracking-wide text-[#999]">
                {selected.code}
              </p>
              <h2
                id="customer-history-title"
                className="mt-1 text-2xl font-bold text-[#2B2B2B]"
              >
                {selected.name}
              </h2>
              <p className="mt-1 text-sm text-[#777]">
                {selected.email} · {selected.phone}
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A0A0A0]">
                Inquiry history
              </h3>
              {selected.inquiries.length === 0 ? (
                <p className="mt-3 text-sm text-[#888]">
                  No inquiries on file for this customer yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {selected.inquiries.map((inquiry) => (
                    <li
                      key={inquiry.id}
                      className="rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA] px-4 py-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#2B2B2B]">
                            {inquiry.cakeName ?? inquiry.occasion}
                          </p>
                          <p className="mt-0.5 text-xs text-[#888]">
                            {inquiry.code} · {inquiry.dateLabel} · {inquiry.occasion}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#555]">
                          {inquiry.statusLabel}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
