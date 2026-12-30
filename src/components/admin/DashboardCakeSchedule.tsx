"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { DashboardScheduleItem } from "@/lib/admin-dashboard";

type Props = {
  items: DashboardScheduleItem[];
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseDateKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month: month - 1, day };
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isSameDay(a: string, b: string) {
  return a === b;
}

function monthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export default function DashboardCakeSchedule({ items }: Props) {
  const today = useMemo(() => new Date(), []);
  const todayKey = dateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const initialMonth = useMemo(() => {
    const upcoming = items.find((item) => item.dateKey >= todayKey);
    if (upcoming) {
      return { year: upcoming.year, month: upcoming.month };
    }
    return { year: today.getFullYear(), month: today.getMonth() };
  }, [items, today, todayKey]);

  const [viewYear, setViewYear] = useState(initialMonth.year);
  const [viewMonth, setViewMonth] = useState(initialMonth.month);
  const [selectedKey, setSelectedKey] = useState(() => {
    const onToday = items.some((item) => item.dateKey === todayKey);
    if (onToday) return todayKey;
    const upcoming = items.find((item) => item.dateKey >= todayKey);
    return upcoming?.dateKey ?? todayKey;
  });

  const datesWithOrders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(item.dateKey, (counts.get(item.dateKey) ?? 0) + item.quantity);
    return counts;
  }, [items]);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      const key = dateKey(date.getFullYear(), date.getMonth(), date.getDate());
      return {
        key,
        day: date.getDate(),
        inMonth: date.getMonth() === viewMonth,
        count: datesWithOrders.get(key) ?? 0,
      };
    });
  }, [viewYear, viewMonth, datesWithOrders]);

  const listItems = useMemo(() => {
    return items.filter((item) => item.dateKey === selectedKey);
  }, [items, selectedKey]);

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  const selectedParsed = parseDateKey(selectedKey);
  const selectedLabel = new Date(selectedParsed.year, selectedParsed.month, selectedParsed.day)
    .toLocaleDateString("en-UG", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.03)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#2B2B2B]">Cake schedule</h2>
          <p className="mt-1 text-sm text-[#777]">
            Days when cakes are needed — based on order event dates.
          </p>
        </div>
        <Link
          href="/admin/orders"
          className="text-sm font-semibold text-tarto-red hover:underline"
        >
          View all orders
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#666] transition hover:bg-[#F5F5F5]"
              aria-label="Previous month"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <p className="text-sm font-bold text-[#2B2B2B]">
              {monthLabel(viewYear, viewMonth)}
            </p>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#666] transition hover:bg-[#F5F5F5]"
              aria-label="Next month"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-[#777]">Counts show cakes needed</span>
            <button type="button" onClick={() => {
              setViewYear(today.getFullYear());
              setViewMonth(today.getMonth());
              setSelectedKey(todayKey);
            }} className="rounded-lg border border-[#DDD] px-3 py-2 text-sm font-semibold text-[#555] hover:bg-[#F5F5F5]">Today</button>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((label) => (
              <span
                key={label}
                className="py-1 text-xs font-semibold uppercase tracking-wide text-[#777]"
              >
                {label}
              </span>
            ))}
            {calendarDays.map((cell) => {
              const selected = isSameDay(cell.key, selectedKey);
              const isToday = isSameDay(cell.key, todayKey);

              return (
                <button
                  key={cell.key}
                  type="button"
                  aria-pressed={selected}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`${cell.key}, ${cell.count} ${cell.count === 1 ? "cake" : "cakes"}${isToday ? ", today" : ""}`}
                  onClick={() => {
                    setSelectedKey(cell.key);
                    if (!cell.inMonth) {
                      const next = parseDateKey(cell.key);
                      setViewYear(next.year);
                      setViewMonth(next.month);
                    }
                  }}
                  className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-semibold transition ${
                    selected
                      ? "bg-tarto-red text-white shadow-sm"
                      : cell.inMonth
                        ? "text-[#2B2B2B] hover:bg-[#FFF5F5]"
                        : "text-[#888] hover:bg-[#FAFAFA]"
                  } ${isToday && !selected ? "ring-2 ring-inset ring-tarto-red" : ""}`}
                >
                  {cell.day}
                  <span aria-hidden="true" className={`min-h-4 text-xs leading-4 ${selected ? "text-white/90" : "text-tarto-red"}`}>
                    {cell.count > 0 ? cell.count : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EEE] pb-4">
            <h3 className="font-semibold text-[#2B2B2B]">{selectedLabel}</h3>
            <span className="rounded-full bg-[#F3F3F4] px-3 py-1 text-sm font-semibold text-[#555]">
              {listItems.reduce((n,i)=>n+i.quantity,0)} cakes · {listItems.length} requests
            </span>
          </div>
          {listItems.length > 0 ? (
            <div className="space-y-3">
            {listItems.map((item) => {
              const overdue = item.dateKey < todayKey;
              const status = item.statusLabel.toLowerCase();
              const badge = status.includes("baking") ? "bg-purple-100 text-purple-800"
                : status.includes("design") ? "bg-blue-100 text-blue-800"
                : status.includes("ready") || item.statusTone === "delivered" ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-900";
              const edge = overdue ? "border-l-red-500" : status.includes("baking") ? "border-l-purple-400"
                : status.includes("design") ? "border-l-blue-400" : status.includes("ready") ? "border-l-emerald-400" : "border-l-amber-400";
              return (
                <Link key={item.id} href={`/admin/orders?record=${encodeURIComponent(item.id)}`}
                  aria-label={`View ${item.code}, ${item.cakeName ?? "Custom cake"}, ${item.customerName}`}
                  className={`flex flex-col gap-3 rounded-xl border border-l-4 border-[#E8E8E8] bg-[#FCFCFD] p-4 transition hover:bg-white hover:shadow-md sm:flex-row sm:items-center sm:justify-between ${edge}`}>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#2B2B2B]">{item.cakeName ?? "Custom cake"}</p>
                    <p className="mt-1 text-sm text-[#555]">{item.customerName}</p>
                    <p className="mt-1 text-sm text-[#777]">{item.detail}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge}`}>{item.statusLabel}</span>
                    {overdue ? <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">Overdue</span> : null}
                    <span className="text-xs font-medium text-[#777]">{item.code}</span>
                  </div>
                </Link>
              );
            })}
            </div>
          ) : (
            <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8E8E8] bg-[#FAFAFA] px-6 text-center">
              <p className="text-sm font-semibold text-[#555]">
                {items.length === 0
                  ? "No upcoming cake dates"
                  : `No cakes needed on ${new Date(
                      selectedParsed.year,
                      selectedParsed.month,
                      selectedParsed.day
                    ).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                    })}`}
              </p>
              <p className="mt-1 text-xs text-[#888]">
                {items.length === 0
                  ? "Event dates from new orders will appear here."
                  : "Select another day on the calendar."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
