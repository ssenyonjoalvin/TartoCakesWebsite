import type { Metadata } from "next";
import AccountingToday from "@/components/admin/accounting/AccountingToday";
import { getLedger } from "@/lib/accounting-view";
import { requireAdminSession } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";

export const metadata: Metadata = { title: "Daily Cash" };

export default async function AccountingPage() {
  const session = await requireAdminSession("accounting.record");

  const { today, day, methods, debts } = await getLedger();

  return (
    <AccountingToday
      today={today}
      day={day}
      methods={methods}
      debts={debts}
      canClose={canAccess(session, "accounting.close")}
      canReopen={canAccess(session, "accounting.reopen")}
    />
  );
}
