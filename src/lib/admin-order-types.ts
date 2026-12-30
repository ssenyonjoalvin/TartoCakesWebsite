export type OrderUiStatus = "new" | "responded" | "fulfilled" | "cancelled";
export type OrderFilter = "all" | "new" | "responded" | "fulfilled";

export type OrderRow = {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  dateLabel: string;
  eventDateLabel: string | null;
  occasion: string;
  occasionTone: "wedding" | "birthday" | "corporate" | "anniversary" | "custom";
  status: OrderUiStatus;
  /** What the customer agreed to pay, or null until it is known. */
  agreedPrice: number | null;
  paid: number;
  message: string;
  notes: string;
  cakeName: string | null;
  size: string | null;
  flavor: string | null;
  design: string;
  delivery: string | null;
  referenceImages: string[];
  avatarTone: string;
};

export const orderStatusLabels: Record<OrderUiStatus, string> = {
  new: "New",
  responded: "Responded",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
};
