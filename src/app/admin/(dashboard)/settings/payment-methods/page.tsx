import type { Metadata } from "next";
import PaymentMethodManager from "@/components/admin/accounting/PaymentMethodManager";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Payment Methods" };

export default async function PaymentMethodsPage() {
  await requireAdminSession("accounting.methods");

  const methods = await prisma.paymentMethod.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { payments: true, expenses: true } } },
  });

  return (
    <PaymentMethodManager
      methods={methods.map((method) => ({
        id: method.id,
        name: method.name,
        heldByCashier: method.heldByCashier,
        active: method.active,
        used: method._count.payments + method._count.expenses > 0,
      }))}
    />
  );
}
