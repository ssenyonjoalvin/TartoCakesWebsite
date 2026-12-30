import { parseEventDate } from "@/lib/quote-form";

/** Which trading days a report covers. Shared by the server and the filters. */

export const REPORT_PERIODS = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
  { id: "custom", label: "Choose dates" },
] as const;

export type ReportPeriod = (typeof REPORT_PERIODS)[number]["id"];

/** Days as YYYY-MM-DD. An empty one means no limit on that side. */
export type DaySpan = { from: string; to: string };
export type ReportRange = DaySpan & { period: ReportPeriod };

export function mondayOf(day: string) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export function reportRange(
  input: { period: string; from: string; to: string },
  today: string
): ReportRange {
  switch (input.period) {
    case "today":
      return { period: "today", from: today, to: today };
    case "week":
      return { period: "week", from: mondayOf(today), to: today };
    case "all":
      return { period: "all", from: "", to: "" };
    case "custom": {
      const from = parseEventDate(input.from) ? input.from : "";
      const to = parseEventDate(input.to) ? input.to : "";
      // Dates typed the wrong way round still mean the days between them.
      return from && to && from > to
        ? { period: "custom", from: to, to: from }
        : { period: "custom", from, to };
    }
    default:
      return { period: "month", from: `${today.slice(0, 7)}-01`, to: today };
  }
}
