import type { DashboardPeriod } from "@/lib/dashboard-period";
import { mondayOf, type DaySpan } from "@/lib/report-range";

/**
 * Turns payments into the dashboard's sales figures. No database here, so it
 * is easy to test. Days are trading days as YYYY-MM-DD, like the Sales page.
 */

/** Everything taken on one trading day, split by where the sale was made. */
export type DayTakings = {
  date: string;
  walkIn: boolean;
  amount: number;
  count: number;
};

export type SalesBucket = { label: string; revenue: number };

export type SalesFigures = {
  total: number;
  /** Compared with the whole of the period before. */
  change: number;
  walkIns: { amount: number; count: number };
  buckets: SalesBucket[];
};

function addDays(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dayLabel(day: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

export function salesSpans(
  period: DashboardPeriod,
  today: string
): { current: DaySpan; previous: DaySpan } {
  if (period === "year") {
    const year = Number(today.slice(0, 4));
    return {
      current: { from: `${year}-01-01`, to: today },
      previous: { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` },
    };
  }
  const from =
    period === "today"
      ? today
      : period === "week"
        ? mondayOf(today)
        : `${today.slice(0, 7)}-01`;
  const before = addDays(from, -1);
  const previousFrom =
    period === "today"
      ? before
      : period === "week"
        ? addDays(from, -7)
        : `${before.slice(0, 7)}-01`;
  return {
    current: { from, to: today },
    previous: { from: previousFrom, to: before },
  };
}

function sum(takings: { amount: number }[]) {
  return takings.reduce((total, item) => total + item.amount, 0);
}

function within(takings: DayTakings[], { from, to }: DaySpan) {
  return takings.filter((item) => item.date >= from && item.date <= to);
}

/** Payments of the open day by Kampala hour, for the "Today" chart. */
export type HourTakings = { hour: number; amount: number };

function toBuckets(
  period: DashboardPeriod,
  today: string,
  takings: DayTakings[],
  hours: HourTakings[]
): SalesBucket[] {
  if (period === "today") {
    return Array.from({ length: 8 }, (_, index) => {
      const hour = index * 3;
      return {
        label: `${hour % 12 || 12}${hour < 12 ? "am" : "pm"}`,
        revenue: sum(
          hours.filter((item) => Math.floor(item.hour / 3) === index)
        ),
      };
    });
  }
  if (period === "year") {
    return Array.from({ length: Number(today.slice(5, 7)) }, (_, index) => {
      const month = `${today.slice(0, 4)}-${String(index + 1).padStart(2, "0")}`;
      return {
        label: dayLabel(`${month}-01`, { month: "short" }),
        revenue: sum(takings.filter((item) => item.date.startsWith(month))),
      };
    });
  }

  const { from } = salesSpans(period, today).current;
  if (period === "week") {
    return Array.from({ length: 7 }, (_, index) => {
      const day = addDays(from, index);
      return {
        label: dayLabel(day, { weekday: "short" }),
        revenue: sum(within(takings, { from: day, to: day })),
      };
    });
  }
  const buckets: SalesBucket[] = [];
  for (let start = from; start <= today; start = addDays(start, 7)) {
    buckets.push({
      label: dayLabel(start, { day: "numeric", month: "short" }),
      revenue: sum(within(takings, { from: start, to: addDays(start, 6) })),
    });
  }
  return buckets;
}

export function salesFigures(
  period: DashboardPeriod,
  today: string,
  takings: DayTakings[],
  hours: HourTakings[]
): SalesFigures {
  const { current, previous } = salesSpans(period, today);
  const now = within(takings, current);
  const walkIns = now.filter((item) => item.walkIn);
  const total = sum(now);
  return {
    total,
    change: total - sum(within(takings, previous)),
    walkIns: {
      amount: sum(walkIns),
      count: walkIns.reduce((count, item) => count + item.count, 0),
    },
    buckets: toBuckets(period, today, now, hours),
  };
}
