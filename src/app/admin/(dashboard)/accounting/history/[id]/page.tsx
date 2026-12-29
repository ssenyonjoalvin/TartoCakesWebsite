import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DayFigures from "@/components/admin/accounting/DayFigures";
import EntryList from "@/components/admin/accounting/EntryList";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { getDay } from "@/lib/accounting-view";
import { requireAdminSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Day Details" };

type Props = { params: Promise<{ id: string }> };

export default async function AccountingDayPage({ params }: Props) {
  await requireAdminSession("accounting.reports");

  const day = await getDay((await params).id);
  if (!day) notFound();

  return (
    <div>
      <Link href="/admin/accounting/history" className="text-sm font-semibold text-tarto-red hover:underline">
        ← Past days
      </Link>
      <div className="mt-3">
        <AdminPageHeader
          title={day.dateLabel}
          description={day.closing ? "This day is closed." : "This day is still open."}
        />
      </div>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <DayFigures day={day} />
        <EntryList entries={day.entries} canVoid={false} />
      </div>
    </div>
  );
}
