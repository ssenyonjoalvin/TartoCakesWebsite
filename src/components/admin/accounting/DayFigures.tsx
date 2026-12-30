import { cardClass } from "@/components/admin/accounting/fields";
import { formatPrice } from "@/data/cakes";
import type { DayView } from "@/lib/accounting-view";

function Line({ label, amount, sign = "", strong, indent }: {
  label: string;
  amount: number;
  sign?: "" | "+" | "−";
  strong?: boolean;
  indent?: boolean;
}) {
  return (
    <div className={`flex items-baseline justify-between gap-4 px-5 py-2.5 ${
      strong ? "border-y border-[#EBEBEB] bg-[#FAFAFA] font-bold text-[#2B2B2B]" : indent ? "text-xs text-[#777]" : "text-sm text-[#444]"
    }`}>
      <dt className={indent ? "pl-4" : ""}>{label}</dt>
      <dd className="whitespace-nowrap tabular-nums">
        {sign ? `${sign} ` : ""}{formatPrice(amount)}
      </dd>
    </div>
  );
}

export function differenceLabel(difference: number) {
  if (difference === 0) return "Matches the records";
  return `${formatPrice(Math.abs(difference))} ${difference < 0 ? "short" : "over"}`;
}

/** The day's sum, written out the way the cashier does it on paper. */
export default function DayFigures({ day }: { day: DayView }) {
  const { figures, salesByMethod, closing } = day;
  return (
    <section aria-label="Day figures" className={`${cardClass} overflow-hidden py-2`}>
      <dl>
        <Line label="Opening cash" amount={figures.openingCash} />
        <Line label={closing ? "Sales" : "Today's sales"} amount={figures.sales} sign="+" />
        {salesByMethod.map((method) => (
          <Line key={method.id} label={method.name} amount={method.total} indent />
        ))}
        <Line label="Total sales" amount={figures.totalSales} strong />
        <Line label="Expenses paid by the cashier" amount={figures.cashierExpenses} sign="−" />
        {salesByMethod.filter((method) => !method.heldByCashier).map((method) => (
          <Line key={method.id} label={`${method.name}, not held by the cashier`} amount={method.total} sign="−" />
        ))}
        <Line label="Cash at hand" amount={figures.cashAtHand} strong />
        {closing ? (
          <>
            <Line label="Cash counted" amount={closing.countedCash} />
            <div className={`mx-5 mt-2 rounded-lg px-3 py-2 text-sm font-semibold ${
              closing.difference === 0 ? "bg-[#E8F5EC] text-[#2F6B45]" : "bg-tarto-red/10 text-tarto-red"
            }`}>
              {differenceLabel(closing.difference)}
            </div>
          </>
        ) : null}
      </dl>
      <div className="space-y-1 px-5 py-3 text-xs text-[#777]">
        {figures.otherExpenses > 0 ? (
          <p>
            Another {formatPrice(figures.otherExpenses)} of expenses was paid from money the cashier does not hold, so it is not subtracted.
          </p>
        ) : null}
        {closing?.note ? <p className="whitespace-pre-wrap">Note: {closing.note}</p> : null}
        <p>Opened by {day.openedBy}.{closing ? ` Closed by ${closing.by}, ${closing.time}.` : ""}</p>
        {day.reopenedBy ? <p>Reopened for corrections by {day.reopenedBy}.</p> : null}
      </div>
    </section>
  );
}
