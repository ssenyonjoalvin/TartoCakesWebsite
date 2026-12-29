import { prisma } from "@/lib/prisma";
import { canAccess, type Access } from "@/lib/permissions";
import { notificationReadPrefix, readNotificationIds } from "@/lib/notification-read-state";

export type AdminNotificationItem = {
  id: string;
  type: "inquiry" | "review";
  title: string;
  detail: string;
  href: string;
  timeLabel: string;
  createdAt: number;
};

export type AdminNotificationSummary = {
  showInquiries: boolean;
  showReviews: boolean;
  newInquiries: number;
  pendingReviews: number;
  unreadInquiries: number;
  unreadReviews: number;
  total: number;
  items: AdminNotificationItem[];
};

function timeLabel(date: Date) {
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-UG", {
    day: "numeric",
    month: "short",
  });
}

/** Notifications name customers, so each kind needs its page's permission. */
export async function getAdminNotifications(
  user: Access & { id: string }
): Promise<AdminNotificationSummary> {
  const userId = user.id;
  const showInquiries = canAccess(user, "orders.manage");
  const showReviews = canAccess(user, "reviews.manage");
  const receipts = await prisma.siteSetting.findMany({
    where: { key: { startsWith: notificationReadPrefix(userId) } },
    select: { key: true },
  });
  const keys = receipts.map((receipt) => receipt.key);
  const orderWhere = { status: "NEW" as const, id: { notIn: readNotificationIds(userId, keys, "inquiry") } };
  const reviewWhere = { status: "PENDING" as const, id: { notIn: readNotificationIds(userId, keys, "review") } };
  const [newInquiries, pendingReviews, unreadInquiries, unreadReviews, recentOrders, recentReviews] =
    await Promise.all([
      showInquiries ? prisma.cakeOrder.count({ where: { status: "NEW" } }) : 0,
      showReviews ? prisma.cakeReview.count({ where: { status: "PENDING" } }) : 0,
      showInquiries ? prisma.cakeOrder.count({ where: orderWhere }) : 0,
      showReviews ? prisma.cakeReview.count({ where: reviewWhere }) : 0,
      prisma.cakeOrder.findMany({
        where: orderWhere,
        orderBy: { createdAt: "desc" },
        take: showInquiries ? 5 : 0,
        select: {
          id: true,
          name: true,
          cakeName: true,
          createdAt: true,
          occasionOther: true,
          cake: { select: { name: true } },
          occasion: { select: { name: true } },
        },
      }),
      prisma.cakeReview.findMany({
        where: reviewWhere,
        orderBy: { createdAt: "desc" },
        take: showReviews ? 5 : 0,
        select: {
          id: true,
          name: true,
          rating: true,
          createdAt: true,
          cake: { select: { name: true } },
        },
      }),
    ]);

  const inquiryItems: AdminNotificationItem[] = recentOrders.map((order) => {
    const cake = order.cakeName ?? order.cake?.name;
    const occasion = order.occasionOther?.trim() || order.occasion?.name;
    const detail = [order.name, cake ?? occasion].filter(Boolean).join(" · ");

    return {
      id: `inquiry-${order.id}`,
      type: "inquiry",
      title: "New quote request",
      detail,
      href: `/admin/orders?record=${encodeURIComponent(order.id)}`,
      timeLabel: timeLabel(order.createdAt),
      createdAt: order.createdAt.getTime(),
    };
  });

  const reviewItems: AdminNotificationItem[] = recentReviews.map((review) => ({
    id: `review-${review.id}`,
    type: "review",
    title: "Review to approve",
    detail: `${review.name} · ${review.rating}★ · ${review.cake.name}`,
    href: `/admin/reviews?record=${encodeURIComponent(review.id)}`,
    timeLabel: timeLabel(review.createdAt),
    createdAt: review.createdAt.getTime(),
  }));

  const items = [...inquiryItems, ...reviewItems]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 6);

  return {
    showInquiries,
    showReviews,
    newInquiries,
    pendingReviews,
    unreadInquiries,
    unreadReviews,
    total: unreadInquiries + unreadReviews,
    items,
  };
}
