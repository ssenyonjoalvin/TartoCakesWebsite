import type { Metadata } from "next";
import CustomerDirectory from "@/components/admin/CustomerDirectory";
import { countCustomersByFilter, getCustomersPage, parseCustomerFilter } from "@/lib/admin-customers";
import {
  pageParam,
  searchParam,
  textParam,
  type SearchParams,
} from "@/lib/admin-table-query";
import { requireAdminSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Customer Management" };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdminSession("customers.view");

  const params = await searchParams;
  const filter = parseCustomerFilter(textParam(params, "status"));
  const search = searchParam(params);
  // A failed read must show the error page, never made-up or missing customers.
  const [{ customers, pagination }, counts] = await Promise.all([
    getCustomersPage(filter, search, pageParam(params) ?? 1),
    countCustomersByFilter(search),
  ]);

  return (
    <CustomerDirectory
      customers={customers}
      pagination={pagination}
      filter={filter}
      search={search}
      counts={counts}
    />
  );
}
