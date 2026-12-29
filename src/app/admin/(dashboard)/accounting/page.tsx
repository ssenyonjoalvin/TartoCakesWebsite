import type { Metadata } from "next";
import AccountingToday from "@/components/admin/accounting/AccountingToday";
import { getLedger } from "@/lib/accounting-view";
import { requireAdminSession } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";

export const metadata: Metadata = { title: "Daily Cash" };

export default async function AccountingPage() {
  const session = await requireAdminSession("accounting.record");

  const { today, day, methods } = await getLedger();

  return (
    <AccountingToday
      today={today}
      day={day}
      methods={methods}
      canClose={canAccess(session, "accounting.close")}
      canReopen={canAccess(session, "accounting.reopen")}
    />
  );
}
