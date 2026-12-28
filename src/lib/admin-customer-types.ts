export type CustomerFilter = "all" | "quote" | "inactive" | "active";

export type CustomerInquiry = {
  id: string;
  code: string;
  dateLabel: string;
  occasion: string;
  cakeName: string | null;
  statusLabel: string;
};

export type CustomerRow = {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  lastInquiry: string;
  status: "quote" | "inactive" | "active";
  avatarTone: string;
  orderCount: number;
  inquiries: CustomerInquiry[];
};

export const customerStatusLabels: Record<CustomerRow["status"], string> = {
  quote: "Quote Requested",
  inactive: "No active order",
  active: "Active Order",
};
