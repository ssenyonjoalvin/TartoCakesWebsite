export type CustomerFilter = "all" | "quote" | "newsletter" | "active";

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
  status: "quote" | "newsletter" | "active";
  avatarTone: string;
  inquiries: CustomerInquiry[];
};
