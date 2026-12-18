"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAdminNotifications } from "@/lib/admin-notifications";
import { notificationReadKey } from "@/lib/notification-read-state";

export async function markNotificationRead(notificationId: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Please sign in again.");
  if (typeof notificationId !== "string" || notificationId.length > 100) {
    throw new Error("Invalid notification.");
  }
  const match = /^(inquiry|review)-(.+)$/.exec(notificationId);
  if (!match) throw new Error("Invalid notification.");
  const [, type, id] = match;
  const record = type === "inquiry"
    ? await prisma.cakeOrder.findUnique({ where: { id }, select: { id: true } })
    : await prisma.cakeReview.findUnique({ where: { id }, select: { id: true } });
  if (record) {
    const key = notificationReadKey(session.id, notificationId);
    await prisma.siteSetting.upsert({
      where: { key },
      create: { key, value: new Date().toISOString() },
      update: {},
    });
  }
  revalidatePath("/admin", "layout");
  return getAdminNotifications(session.id);
}
