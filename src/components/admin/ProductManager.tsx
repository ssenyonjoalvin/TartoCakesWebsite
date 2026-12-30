"use client";

import { useMemo } from "react";
import Link from "next/link";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminTable, { Amount, recordLink, StatusBadge } from "@/components/admin/table/AdminTable";
import RowMenu from "@/components/admin/table/RowMenu";
import TablePagination from "@/components/admin/TablePagination";
import { useTablePagination } from "@/components/admin/useTablePagination";
import {
  deleteProduct,
  toggleProductPublished,
} from "@/app/admin/(dashboard)/products/actions";
import { matchesSearch, useAdminSearch } from "@/components/admin/AdminSearch";
import type { ProductOption, ProductRow } from "@/components/admin/product-types";

type Props = {
  products: ProductRow[];
  occasions: ProductOption[];
  flavors: ProductOption[];
  sizes: ProductOption[];
};

function formatPrice(amount: number) {
  return amount.toLocaleString("en-UG");
}

export default function ProductManager({
  products,
  occasions,
  flavors,
  sizes,
}: Props) {
  const { query } = useAdminSearch();
  const sizeNameById = useMemo(() => {
    return new Map(sizes.map((size) => [size.id, size.name]));
  }, [sizes]);

  const visible = useMemo(() => {
    return products.filter((product) =>
      matchesSearch(
        query,
        product.name,
        product.description,
        product.occasionName,
        product.flavorName,
        product.sizeNames.join(" "),
        formatPrice(product.price)
      )
    );
  }, [products, query]);

  const pagination = useTablePagination(visible, query);

  return (
    <div>
      <AdminPageHeader
        title="Product Management"
        description="Manage cakes with occasion, flavor, sizes, price, and uploaded images."
        actions={
          <Link
            href="/admin/products/new"
            className="rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white hover:bg-tarto-red/90"
          >
            + Add cake
          </Link>
        }
      />

      {(occasions.length === 0 || flavors.length === 0 || sizes.length === 0) && (
        <div className="mt-4 rounded-xl border border-[#F6D9A8] bg-[#FFF8EB] px-4 py-3 text-sm text-[#7A5A20]">
          Add active items in Settings first
          {occasions.length === 0 ? " (Occasions)" : ""}
          {flavors.length === 0 ? " (Flavors)" : ""}
          {sizes.length === 0 ? " (Sizes)" : ""}.
        </div>
      )}

      <AdminTable
        className="mt-6"
        headings={["Cake", "Price", "Occasion", "Flavor", "Sizes", { label: "Actions", hidden: true }]}
        empty={
          pagination.total > 0 ? null : query.trim() ? (
            `No products match “${query.trim()}”.`
          ) : (
            <>
              No cakes yet.{" "}
              <Link href="/admin/products/new" className="font-semibold text-tarto-red hover:underline">
                Add your first product
              </Link>
              .
            </>
          )
        }
        footer={
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            label="products"
          />
        }
      >
        {pagination.items.map((product) => (
          <tr key={product.id}>
            <td className="min-w-64">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product.image} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-[#F3F3F3] object-cover" />
                <Link href={`/admin/products/${product.id}/edit`} title={product.description} className={recordLink}>
                  {product.name}
                </Link>
                <StatusBadge tone={product.published ? "good" : "muted"}>
                  {product.published ? "Published" : "Draft"}
                </StatusBadge>
              </div>
            </td>
            <td><Amount value={product.price} /></td>
            <td className="whitespace-nowrap">{product.occasionName ?? "—"}</td>
            <td className="whitespace-nowrap">{product.flavorName ?? "—"}</td>
            <td className="min-w-32">
              {product.sizeNames.length > 0
                ? product.sizeNames.join(", ")
                : product.sizeIds
                    .map((id) => sizeNameById.get(id) ?? id)
                    .join(", ") || "—"}
            </td>
            <td>
              <RowMenu
                label={product.name}
                actions={[
                  { label: "Edit", href: `/admin/products/${product.id}/edit` },
                  {
                    label: product.published ? "Unpublish" : "Publish",
                    action: toggleProductPublished,
                    fields: { id: product.id, published: String(product.published) },
                  },
                  {
                    label: "Delete",
                    danger: true,
                    action: deleteProduct,
                    fields: { id: product.id },
                    confirm: `Delete "${product.name}"? This cannot be undone.`,
                  },
                ]}
              />
            </td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
