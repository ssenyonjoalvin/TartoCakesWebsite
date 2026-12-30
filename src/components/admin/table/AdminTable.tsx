import type { ReactNode } from "react";

/** The one look for every admin table. Change it here and they all follow. */

type Heading = string | { label: string; className?: string; hidden?: boolean };

/** For a column whose text moves under the main cell on a phone. */
export const wideOnly = "hidden sm:table-cell";
/** Small second line inside a cell. */
export const subText = "text-xs text-[#6B6B6B]";
/** A name that opens the record. */
export const recordLink =
  "text-left font-semibold text-[#2B2B2B] underline-offset-4 hover:text-tarto-red hover:underline";

export default function AdminTable({
  headings,
  empty,
  busy = false,
  className = "mt-4",
  children,
  footer,
}: {
  headings: Heading[];
  /** Shown in place of the rows when there are none. */
  empty?: ReactNode;
  busy?: boolean;
  className?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div aria-busy={busy} className={`${className} transition-opacity ${busy ? "opacity-60" : ""}`}>
      {/* "relative" keeps screen-reader-only text inside the scrolling area. */}
      <div className="relative overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="text-xs font-semibold uppercase tracking-wide text-[#5C5C5C]">
              {headings.map((heading) => {
                const { label, className: extra = "", hidden = false } =
                  typeof heading === "string" ? { label: heading } : heading;
                return (
                  <th
                    key={label}
                    scope="col"
                    className={`whitespace-nowrap bg-[#E8E8EB] px-3 py-2.5 font-semibold first:rounded-l-lg last:rounded-r-lg sm:px-4 ${extra}`}
                  >
                    {hidden ? <span className="sr-only">{label}</span> : label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="text-[#444] [&>tr]:border-b [&>tr]:border-[#E2E2E5] [&>tr:last-child]:border-b-0 [&>tr>td]:px-3 [&>tr>td]:py-2.5 sm:[&>tr>td]:px-4">
            {empty ? (
              <tr>
                <td colSpan={headings.length} className="text-center text-[#6B6B6B]">
                  <div className="py-10">{empty}</div>
                </td>
              </tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

export type Tone = "good" | "wait" | "info" | "bad" | "muted";

export const toneClasses: Record<Tone, string> = {
  good: "bg-[#DDF3E0] text-[#21683A]",
  wait: "bg-[#FBEFC0] text-[#75560E]",
  info: "bg-[#DFE9F6] text-[#38557A]",
  bad: "bg-[#FBE0E0] text-[#A32222]",
  muted: "bg-[#E6E6E9] text-[#555]",
};

export function StatusBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}

/** Whole shillings: a bold number with a quiet currency after it. */
export function Amount({
  value,
  sign = "",
  currency = true,
  className = "text-[#2B2B2B]",
}: {
  value: number;
  sign?: "" | "+" | "−";
  /** Off in a wide table that names the currency once above it. */
  currency?: boolean;
  className?: string;
}) {
  return (
    <span className={`whitespace-nowrap font-bold tabular-nums ${className}`}>
      {sign}
      {value.toLocaleString("en-UG")}
      {currency ? <span className="text-xs font-normal text-[#6B6B6B]"> UGX</span> : null}
    </span>
  );
}
