"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { canAccess, type Access, type Permission } from "@/lib/permissions";

type NavItem = {
  href: string;
  /** Has pages below it with their own link, so match this address only. */
  exact?: boolean;
  label: string;
  /** Without this, everyone who is signed in sees the link. */
  needs?: "ADMIN" | Permission;
  badge?: "inquiries" | "reviews";
  icon: ReactNode;
};

const iconClass = "h-[18px] w-[18px] shrink-0";

const icons = {
  dashboard: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="5" rx="1.5" />
      <rect x="13" y="10" width="8" height="11" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
    </svg>
  ),
  users: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 19a6.5 6.5 0 0 1 13 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M19.5 19a4.5 4.5 0 0 0-3-4.2" />
    </svg>
  ),
  blog: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 5h16v14H4z" />
      <path d="M8 9h8M8 13h5" />
    </svg>
  ),
  products: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" />
      <path d="M12 12 4 7M12 12l8-5M12 12v10" />
    </svg>
  ),
  orders: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M7 7h13l-1.5 8H8.5L7 7Z" />
      <path d="M7 7 6 4H3" />
      <circle cx="9" cy="19" r="1.5" />
      <circle cx="17" cy="19" r="1.5" />
    </svg>
  ),
  media: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11" r="2" />
      <path d="m21 16-5-5-7 7" />
    </svg>
  ),
  customers: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19a7 7 0 0 1 14 0" />
    </svg>
  ),
  reviews: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3.6 14.5 9l6 .7-4.4 4 1.2 5.9L12 16.8 6.7 19.6l1.2-5.9L3.5 9.7 9.5 9 12 3.6Z" />
    </svg>
  ),
  cash: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6.5 9.5v5M17.5 9.5v5" />
    </svg>
  ),
  days: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4M8 14h8" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" className={iconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ),
};

type NavGroup = {
  id: string;
  label: string;
  icon: ReactNode;
  items: NavItem[];
};

const dailyItems: NavItem[] = [
  { href: "/admin", needs: "dashboard.view", label: "Dashboard", icon: icons.dashboard },
  { href: "/admin/orders", needs: "orders.manage", label: "Orders & Inquiries", badge: "inquiries", icon: icons.orders },
  { href: "/admin/customers", needs: "customers.view", label: "Customers", icon: icons.customers },
  { href: "/admin/reviews", needs: "reviews.manage", label: "Cake Reviews", badge: "reviews", icon: icons.reviews },
];

const groups: NavGroup[] = [
  {
    id: "accounting", label: "Accounting", icon: icons.cash,
    items: [
      { href: "/admin/accounting", exact: true, needs: "accounting.record", label: "Daily Cash", icon: icons.cash },
      { href: "/admin/accounting/sales", needs: "accounting.reports", label: "Sales", icon: icons.cash },
      { href: "/admin/accounting/expenses", needs: "accounting.reports", label: "Expenses", icon: icons.cash },
      { href: "/admin/accounting/debtors", needs: "accounting.record", label: "Debtors", icon: icons.customers },
      { href: "/admin/accounting/history", needs: "accounting.reports", label: "Past Days", icon: icons.days },
    ],
  },
  {
    id: "catalog", label: "Cake Catalog", icon: icons.products,
    items: [
      { href: "/admin/products", needs: "catalog.manage", label: "Cakes", icon: icons.products },
      { href: "/admin/settings/flavors", needs: "catalog.manage", label: "Flavors", icon: icons.settings },
      { href: "/admin/settings/sizes", needs: "catalog.manage", label: "Sizes", icon: icons.settings },
      { href: "/admin/settings/occasions", needs: "catalog.manage", label: "Occasions", icon: icons.settings },
    ],
  },
  {
    id: "content", label: "Website Content", icon: icons.blog,
    items: [
      { href: "/admin/blog", needs: "content.manage", label: "Blog Posts", icon: icons.blog },
      { href: "/admin/media", needs: "content.manage", label: "Media Library", icon: icons.media },
      { href: "/admin/settings/faq", needs: "content.manage", label: "FAQs", icon: icons.settings },
    ],
  },
  {
    id: "settings", label: "Settings", icon: icons.settings,
    items: [
      { href: "/admin/settings/business", needs: "business.manage", label: "Business & Delivery", icon: icons.settings },
      { href: "/admin/settings/whatsapp", label: "WhatsApp Ordering", needs: "ADMIN", icon: icons.settings },
      { href: "/admin/users", label: "Staff Accounts", needs: "ADMIN", icon: icons.users },
      { href: "/admin/settings/payment-methods", label: "Payment Methods", needs: "accounting.methods", icon: icons.cash },
      { href: "/admin/settings/roles", label: "Staff Roles", needs: "ADMIN", icon: icons.users },
      { href: "/admin/profile", label: "My Profile", icon: icons.customers },
    ],
  },
];

function isActive(pathname: string, { href, exact }: NavItem) {
  return pathname === href || (!exact && href !== "/admin" && pathname.startsWith(`${href}/`));
}

function navClass(active: boolean) {
  return `relative flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
    active ? "bg-[#FBEAEA] text-tarto-red" : "text-[#555] hover:bg-[#F0F0F0] hover:text-tarto-ink"
  }`;
}

export default function AdminNav({
  access, newInquiries = 0, pendingReviews = 0, onNavigate,
}: {
  access: Access;
  newInquiries?: number;
  pendingReviews?: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const visible = (item: NavItem) => !item.needs || canAccess(access, item.needs);
  const daily = dailyItems.filter(visible);
  const navId = useId();
  const [expanded, setExpanded] = useState<{ pathname: string; groups: Record<string, boolean> }>({ pathname, groups: {} });
  // On navigation, reveal the current page without requiring another click.
  const overrides = expanded.pathname === pathname ? expanded.groups : {};

  function renderLink(item: NavItem, nested = false) {
    const active = isActive(pathname, item);
    const count = item.badge === "inquiries" ? newInquiries : item.badge === "reviews" ? pendingReviews : 0;
    return (
      <Link key={item.href} href={item.href} onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`${navClass(active)} ${nested ? "py-2.5" : ""}`}>
        {!nested ? <span aria-hidden="true">{item.icon}</span> : null}
        <span className="min-w-0 flex-1 leading-snug">{item.label}</span>
        {count > 0 ? (
          <span className="min-w-5 rounded-full bg-tarto-red px-1.5 py-1 text-center text-xs font-bold leading-none text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
        {active ? <span className="absolute inset-y-1.5 right-0 w-[3px] rounded-l-full bg-tarto-red" /> : null}
      </Link>
    );
  }

  return (
    <nav aria-label="Admin navigation" className="flex flex-1 flex-col px-3 py-4">
      {daily.length > 0 ? (
        <>
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-[#777]">Daily Work</p>
          <div className="space-y-1">{daily.map((item) => renderLink(item))}</div>
        </>
      ) : null}
      <div className="mt-5 space-y-1 border-t border-[#EAEAEA] pt-4">
        {groups.map((group) => {
          const items = group.items.filter(visible);
          if (items.length === 0) return null;
          const active = items.some((item) => isActive(pathname, item));
          const open = overrides[group.id] ?? active;
          const panelId = `${navId}-${group.id}`;
          return (
            <div key={group.id}>
              <button type="button" aria-expanded={open} aria-controls={panelId}
                onClick={() => setExpanded({ pathname, groups: { ...overrides, [group.id]: !open } })}
                className={`${navClass(active)} w-full`}>
                <span aria-hidden="true">{group.icon}</span>
                <span className="flex-1 text-left">{group.label}</span>
                <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                  fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <div id={panelId} hidden={!open} className="ml-5 mt-1 space-y-1 border-l border-[#DDD] pl-3">
                {items.map((item) => renderLink(item, true))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-5 border-t border-[#EAEAEA] pt-4">
        <Link href="/" onClick={onNavigate}
          className="flex items-center justify-center rounded-xl border border-[#DDD] bg-white px-4 py-2.5 text-sm font-semibold text-[#555] transition hover:bg-[#F0F0F0]">
          View Website
        </Link>
      </div>
    </nav>
  );
}
