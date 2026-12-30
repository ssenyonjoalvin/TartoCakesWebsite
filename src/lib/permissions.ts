/**
 * What each member of staff may do. Shared by the server checks and the admin
 * screens, so it must not import anything that only runs on the server.
 *
 * Staff accounts, roles and the WhatsApp number are deliberately not listed:
 * they stay with full admins, so nobody can give themselves more access.
 */
export const PERMISSIONS = [
  { id: "dashboard.view", group: "Daily work", label: "See the dashboard", hint: "Includes customer names. Sales figures show only with the permission to see past days, sales and expenses" },
  { id: "orders.manage", group: "Daily work", label: "Manage orders and inquiries" },
  { id: "customers.view", group: "Daily work", label: "See and export customers" },
  { id: "reviews.manage", group: "Daily work", label: "Approve and delete reviews" },
  { id: "accounting.record", group: "Accounting", label: "Record sales and expenses", hint: "Includes finding orders by customer name, and the names and phones of debtors" },
  { id: "accounting.close", group: "Accounting", label: "Open and close the day" },
  { id: "accounting.reopen", group: "Accounting", label: "Reopen a closed day" },
  { id: "accounting.reports", group: "Accounting", label: "See and export past days, sales and expenses" },
  { id: "accounting.methods", group: "Accounting", label: "Set up payment methods", hint: "Decides what counts as cash at hand" },
  { id: "catalog.manage", group: "Website", label: "Manage cakes, flavors, sizes and occasions" },
  { id: "content.manage", group: "Website", label: "Manage blog posts, photos and FAQs" },
  { id: "business.manage", group: "Website", label: "Change business and delivery details" },
] as const satisfies readonly {
  id: string;
  group: string;
  label: string;
  hint?: string;
}[];

export type Permission = (typeof PERMISSIONS)[number]["id"];

/** The parts of a signed-in person that decide what they may do. */
export type Access = {
  role: "ADMIN" | "EDITOR";
  permissions: Permission[];
};

/** These are done on the Daily Cash page, which needs accounting.record. */
export function missingForAccounting(permissions: Permission[]) {
  return (
    !permissions.includes("accounting.record") &&
    (permissions.includes("accounting.close") ||
      permissions.includes("accounting.reopen"))
  );
}

/** What Editors could do before roles existed. Money is not included. */
export const EDITOR_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "orders.manage",
  "customers.view",
  "reviews.manage",
  "catalog.manage",
  "content.manage",
  "business.manage",
];

/** Keeps only names this version knows, so bad stored data never adds access. */
export function parsePermissions(value: unknown): Permission[] {
  if (!Array.isArray(value)) return [];
  return PERMISSIONS.map((item) => item.id).filter((id) => value.includes(id));
}

export function permissionsFor(user: {
  role: Access["role"];
  staffRole?: { permissions: unknown } | null;
}): Permission[] {
  if (user.role === "ADMIN") return PERMISSIONS.map((item) => item.id);
  if (user.staffRole) return parsePermissions(user.staffRole.permissions);
  return EDITOR_PERMISSIONS;
}

/** "ADMIN" means full admins only, whatever permissions a role has. */
export function canAccess(access: Access, needed: "ADMIN" | Permission) {
  if (access.role === "ADMIN") return true;
  return needed !== "ADMIN" && access.permissions.includes(needed);
}

export function roleLabel(user: {
  role: Access["role"];
  staffRole?: { name: string } | null;
}) {
  if (user.role === "ADMIN") return "Admin";
  return user.staffRole?.name ?? "Editor";
}

const LANDING_PAGES: [string, Permission][] = [
  ["/admin", "dashboard.view"],
  ["/admin/accounting", "accounting.record"],
  ["/admin/orders", "orders.manage"],
  ["/admin/customers", "customers.view"],
  ["/admin/reviews", "reviews.manage"],
  ["/admin/products", "catalog.manage"],
  ["/admin/blog", "content.manage"],
  ["/admin/settings/business", "business.manage"],
  ["/admin/accounting/history", "accounting.reports"],
  ["/admin/settings/payment-methods", "accounting.methods"],
];

/**
 * The first page this person may open. The profile page needs no permission,
 * so sending someone here can never loop.
 */
export function landingPage(access: Access) {
  return (
    LANDING_PAGES.find(([, permission]) => canAccess(access, permission))?.[0] ??
    "/admin/profile"
  );
}
