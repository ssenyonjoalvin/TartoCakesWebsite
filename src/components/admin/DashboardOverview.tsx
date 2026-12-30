import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/data/cakes";
import AdminTable, { Amount, StatusBadge, subText } from "@/components/admin/table/AdminTable";
import DashboardPeriodFilter from "@/components/admin/DashboardPeriodFilter";
import DashboardCakeSchedule from "@/components/admin/DashboardCakeSchedule";
import type { SalesBucket } from "@/lib/dashboard-sales";
import {
  type DashboardData,
  type DashboardPeriod,
} from "@/lib/admin-dashboard";

type Props = {
  userName: string;
  data: DashboardData;
  period: DashboardPeriod;
  canSeeDebtors: boolean;
};

const statusTones = {
  pending: "wait",
  progress: "info",
  delivered: "good",
  cancelled: "bad",
} as const;

function DonutChart({
  segments,
}: {
  segments: DashboardData["customerTypes"];
}) {
  const total = segments.reduce((sum, item) => sum + item.count, 0);
  const ringTotal = total || 1;
  let offset = 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#F0F0F0"
            strokeWidth="18"
          />
          {total > 0
            ? segments
                .filter((segment) => segment.count > 0)
                .map((segment) => {
                  const length = (segment.count / ringTotal) * circumference;
                  const dasharray = `${length} ${circumference - length}`;
                  const dashoffset = -offset;
                  offset += length;
                  return (
                    <circle
                      key={segment.label}
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="18"
                      strokeDasharray={dasharray}
                      strokeDashoffset={dashoffset}
                      strokeLinecap="butt"
                    />
                  );
                })
            : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-2xl font-bold text-[#2B2B2B]">{total}</p>
          <p className="text-xs text-[#888]">{total === 1 ? "Order" : "Orders"}</p>
        </div>
      </div>
      <div className="mt-5 w-full space-y-2">
        {segments
          .filter((segment) => segment.count > 0)
          .map((segment) => (
          <div key={segment.label} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: segment.color }}
              />
              <span className="text-[#555]">{segment.label}</span>
            </div>
            <span className="font-semibold text-[#2B2B2B]">
              {segment.count.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SalesChart({ buckets }: { buckets: SalesBucket[] }) {
  const maxValue = Math.max(...buckets.map((bucket) => bucket.revenue), 1);
  const columnClass =
    buckets.length <= 5
      ? "grid-cols-5"
      : buckets.length <= 7
        ? "grid-cols-7"
        : buckets.length <= 8
          ? "grid-cols-8"
          : "grid-cols-12";

  return (
    <div>
      <div className="mb-4 flex items-center gap-4 text-xs text-[#777]">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-tarto-yellow" />
          Money received, from walk-ins and orders
        </span>
      </div>
      <div className={`grid h-56 items-end gap-2 sm:gap-4 ${columnClass}`}>
        {buckets.map((bucket) => (
          <div key={bucket.label} className="flex h-full flex-col items-center justify-end gap-2">
            <div className="flex h-full w-full items-end justify-center">
              <div
                className="w-5 rounded-t-md bg-tarto-yellow sm:w-7"
                style={{
                  height: `${(bucket.revenue / maxValue) * 100}%`,
                  minHeight: bucket.revenue ? 8 : 0,
                }}
                title={`${bucket.label}: ${formatPrice(bucket.revenue)}`}
              />
            </div>
            <span className="text-[10px] text-[#888] sm:text-xs">{bucket.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardOverview({ userName, data, period, canSeeDebtors }: Props) {
  const conversionRate =
    data.websiteInquiries > 0
      ? Math.round((data.websiteCompleted / data.websiteInquiries) * 100)
      : 0;

  const periodSummary =
    period === "today"
      ? "today"
      : period === "week"
        ? "this week"
        : period === "month"
          ? "this month"
          : "this year";

  const { money } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-bold tracking-tight text-[#2B2B2B]">
            Welcome back, {userName.split(" ")[0]}!
          </h1>
          <p className="mt-1 text-sm text-[#777]">
            Here is how Tarto Cakes is performing {periodSummary}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DashboardPeriodFilter period={period} />
          <Link
            href="/admin/orders"
            className="rounded-full bg-[#2B2B2B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#444]"
          >
            View orders
          </Link>
        </div>
      </div>

      <div className={`grid gap-4 sm:grid-cols-2 ${money ? "xl:grid-cols-4" : ""}`}>
        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
          <p className="text-sm font-semibold text-[#777]">Order completion rate</p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <p className="text-4xl font-bold text-[#2B2B2B]">{data.completionRate}%</p>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                data.completionDelta >= 0
                  ? "bg-[#E8F5EC] text-[#2F6B45]"
                  : "bg-[#F5E8E8] text-[#8A4A4A]"
              }`}
            >
              {data.completionDelta >= 0 ? "+" : ""}
              {data.completionDelta}%
            </span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#F0F0F0]">
            <div
              className="h-full rounded-full bg-tarto-red"
              style={{ width: `${data.completionRate}%` }}
            />
          </div>
        </div>

        {money ? (
          <>
            <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
              <p className="text-sm font-semibold text-[#777]">Sales</p>
              <p className="mt-3 text-2xl font-bold text-[#2B2B2B]">{formatPrice(money.sales.total)}</p>
              <p className="mt-2 text-sm text-[#6B6B6B]">
                {formatPrice(Math.abs(money.sales.change))}{" "}
                {money.sales.change >= 0 ? "more" : "less"} {data.comparisonLabel}
              </p>
              <p className="mt-3 border-t border-[#F0F0F0] pt-3 text-sm text-[#444]">
                <strong>{formatPrice(money.sales.walkIns.amount)}</strong> from{" "}
                {money.sales.walkIns.count.toLocaleString("en-UG")} walk-in{" "}
                {money.sales.walkIns.count === 1 ? "sale" : "sales"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
              <p className="text-sm font-semibold text-[#777]">Still owed to you</p>
              <p className="mt-3 text-2xl font-bold text-[#2B2B2B]">{formatPrice(money.debts.owed)}</p>
              <p className="mt-2 text-sm text-[#6B6B6B]">
                On {money.debts.count.toLocaleString("en-UG")}{" "}
                {money.debts.count === 1 ? "order" : "orders"}, from any date
              </p>
              {canSeeDebtors && money.debts.count > 0 ? (
                <Link href="/admin/accounting/debtors" className="mt-3 inline-flex text-sm font-semibold text-tarto-red hover:underline">
                  See debtors
                </Link>
              ) : null}
            </div>
          </>
        ) : null}

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
          <p className="text-sm font-semibold text-[#777]">Website orders completed</p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <p className="text-4xl font-bold text-[#2B2B2B]">{conversionRate}%</p>
          </div>
          <div className="mt-4 space-y-2">
            <div>
              <div className="mb-1 flex justify-between text-xs text-[#777]">
                <span>Website inquiries</span>
                <span>{data.websiteInquiries.toLocaleString()}</span>
              </div>
              <div className="h-2 rounded-full bg-[#E8EEF6]">
                <div className="h-full w-full rounded-full bg-[#5B6B8C]" />
              </div>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-[#777]">
                <span>Completed orders</span>
                <span>{data.websiteCompleted.toLocaleString()}</span>
              </div>
              <div className="h-2 rounded-full bg-[#F0F0F0]">
                <div
                  className="h-full rounded-full bg-tarto-yellow"
                  style={{ width: `${conversionRate}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <DashboardCakeSchedule items={data.scheduleItems} />

      <div className={`grid gap-4 ${money ? "xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" : ""}`}>
        {money ? (
          <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#2B2B2B]">Sales</h2>
              <Link href="/admin/accounting/sales" className="text-sm font-semibold text-tarto-red hover:underline">
                See every sale
              </Link>
            </div>
            <div className="mt-5">
              <SalesChart buckets={money.sales.buckets} />
            </div>
          </div>
        ) : null}

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)] sm:p-6">
          <h2 className="text-lg font-bold text-[#2B2B2B]">Occasions</h2>
          <div className="mt-5">
            <DonutChart segments={data.customerTypes} />
          </div>
          <Link
            href="/admin/customers"
            className="mt-4 inline-flex text-sm font-semibold text-tarto-red hover:underline"
          >
            More details
          </Link>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-[#EBEBEB] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0F0] px-5 py-4">
            <h2 className="text-lg font-bold text-[#2B2B2B]">Recent orders</h2>
            <Link
              href="/admin/orders"
              className="text-sm font-semibold text-tarto-red hover:underline"
            >
              View all
            </Link>
          </div>
          <AdminTable
            className="p-3"
            headings={["Order", "Customer", "Value", "Needed by"]}
            empty={data.recentOrders.length === 0 ? "No orders in this period yet." : null}
          >
            {data.recentOrders.map((order) => (
              <tr key={order.id}>
                <td className="whitespace-nowrap">
                  <p className="mb-0.5 font-semibold text-[#2B2B2B]">{order.code}</p>
                  <StatusBadge tone={statusTones[order.statusTone]}>{order.statusLabel}</StatusBadge>
                </td>
                <td>
                  <p className="font-semibold text-[#2B2B2B]">{order.name}</p>
                  <p className={subText}>{order.occasion}</p>
                </td>
                <td>{order.value ? <Amount value={order.value} /> : "—"}</td>
                <td className="whitespace-nowrap">{order.eventDateLabel ?? "—"}</td>
              </tr>
            ))}
          </AdminTable>
        </div>

        <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)] sm:p-6">
          <h2 className="text-lg font-bold text-[#2B2B2B]">Top performing cakes</h2>
          <div className="mt-5 space-y-4">
            {data.topCakes.length > 0 ? (
              data.topCakes.map((cake) => (
                <div key={cake.name} className="flex items-center gap-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F5F5F5]">
                    <Image
                      src={cake.image}
                      alt={cake.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-[#2B2B2B]">{cake.name}</p>
                    <p className="text-xs capitalize text-[#888]">{cake.category}</p>
                  </div>
                  <p className="text-sm font-bold text-tarto-red">{cake.sold} sold</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-[#888]">
                Cake popularity will appear once orders start coming in.
              </p>
            )}
          </div>
          <Link
            href="/admin/products"
            className="mt-5 inline-flex text-sm font-semibold text-tarto-red hover:underline"
          >
            Manage products
          </Link>
        </div>
      </div>
    </div>
  );
}
