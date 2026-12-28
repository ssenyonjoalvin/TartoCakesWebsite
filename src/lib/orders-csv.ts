import { orderStatusLabels, type OrderRow } from "@/lib/admin-order-types";

const HEADER = [
  "Order ID",
  "Customer",
  "Email",
  "Phone",
  "Date Received",
  "Needed By",
  "Occasion",
  "Status",
  "Cake",
  "Cake wording",
  "Comments",
  "Design",
  "Delivery",
  "Reference photos",
];

/**
 * Customers type most of these values. A spreadsheet runs a cell that starts
 * with = + - or @ as a formula, so those get a leading apostrophe. Phone
 * numbers such as +256 700 000 000 are left alone.
 */
export function csvCell(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  const risky = /^[=+\-@]/.test(text) && !/^\+[\d\s()-]+$/.test(text);
  return `"${(risky ? `'${text}` : text).replace(/"/g, '""')}"`;
}

function line(values: string[]) {
  return `${values.map(csvCell).join(",")}\r\n`;
}

export function ordersCsvHeader() {
  return line(HEADER);
}

export function ordersCsvLines(rows: OrderRow[]) {
  return rows
    .map((row) =>
      line([
        row.code,
        row.name,
        row.email,
        row.phone,
        row.dateLabel,
        row.eventDateLabel ?? "",
        row.occasion,
        orderStatusLabels[row.status],
        row.cakeName ?? "",
        row.message,
        row.notes,
        row.design,
        row.delivery ?? "",
        row.referenceImages.join(" "),
      ])
    )
    .join("");
}
