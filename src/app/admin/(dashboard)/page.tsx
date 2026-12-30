import type { Metadata } from "next";
import DashboardOverview from "@/components/admin/DashboardOverview";
import { requireAdminSession } from "@/lib/auth";
import {
  getDashboardData,
} from "@/lib/admin-dashboard";
import { canAccess } from "@/lib/permissions";
import { parseDashboardPeriod } from "@/lib/dashboard-period";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

type Props = {
  searchParams: Promise<{ period?: string }>;
};

export default async function AdminDashboardPage({ searchParams }: Props) {
  const session = await requireAdminSession("dashboard.view");

  const params = await searchParams;
  const period = parseDashboardPeriod(params.period);
  const data = await getDashboardData(period, {
    showMoney: canAccess(session, "accounting.reports"),
  });

  return (
    <DashboardOverview
      userName={session.name}
      data={data}
      period={period}
      canSeeDebtors={canAccess(session, "accounting.record")}
    />
  );
}
