"use client";

import Link from "next/link";
import { useState } from "react";
import {
  closeDayAction,
  openDayAction,
  recordExpenseAction,
  reopenDayAction,
} from "@/app/admin/(dashboard)/accounting/actions";
import DayFigures, { differenceLabel } from "@/components/admin/accounting/DayFigures";
import EntryList from "@/components/admin/accounting/EntryList";
import {
  AmountField,
  cardClass,
  inputClass,
  labelClass,
  MethodField,
  MoneyForm,
  newFormId,
  primaryButton,
  secondaryButton,
} from "@/components/admin/accounting/fields";
import SaleForm from "@/components/admin/accounting/SaleForm";
import AdminDialog from "@/components/admin/AdminDialog";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { formatPrice } from "@/data/cakes";
import { MAX_CASH, parseAmount } from "@/lib/accounting";
import type { DayView, DebtTotals } from "@/lib/accounting-view";

type Method = { id: string; name: string };

type Props = {
  today: string;
  /** The open day, or the last closed one. Null before the first day. */
  day: DayView | null;
  methods: Method[];
  debts: DebtTotals;
  canClose: boolean;
  canReopen: boolean;
};

function ExpenseForm({ methods, onDone }: { methods: Method[]; onDone: () => void }) {
  const [formId] = useState(newFormId);
  return (
    <MoneyForm action={recordExpenseAction} submitLabel="Save expense" onDone={onDone} onCancel={onDone}>
      <input type="hidden" name="formId" value={formId} />
      <div>
        <label htmlFor="description" className={labelClass}>What was it for?</label>
        <input id="description" name="description" required maxLength={255} placeholder="e.g. Flour and eggs" className={inputClass} />
      </div>
      <AmountField name="amount" label="Amount spent (UGX)" />
      <MethodField methods={methods} label="Paid from" />
    </MoneyForm>
  );
}

function CloseForm({ day, onDone }: { day: DayView; onDone: () => void }) {
  const [counted, setCounted] = useState("");
  const amount = parseAmount(counted, MAX_CASH);
  const difference = amount === null ? null : amount - day.figures.cashAtHand;
  return (
    <MoneyForm action={closeDayAction} submitLabel="Close the day" onDone={onDone} onCancel={onDone}>
      <input type="hidden" name="dayId" value={day.id} />
      <p className="rounded-xl bg-[#FAFAFA] px-4 py-3 text-sm text-[#444]">
        The records say you should have <strong>{formatPrice(day.figures.cashAtHand)}</strong>.
      </p>
      <AmountField name="countedCash" label="Cash you counted (UGX)" hint="The next day starts with this amount." onChange={setCounted} />
      {difference !== null ? (
        <p role="status" className={`text-sm font-semibold ${difference === 0 ? "text-[#2F6B45]" : "text-tarto-red"}`}>
          {differenceLabel(difference)}
        </p>
      ) : null}
      <div>
        <label htmlFor="note" className={labelClass}>
          Note {difference ? "(needed, because the amounts differ)" : "(optional)"}
        </label>
        <textarea id="note" name="note" rows={2} maxLength={1000} required={Boolean(difference)} className={inputClass} />
      </div>
    </MoneyForm>
  );
}

function StartDay({ day, canClose }: { day: DayView | null; canClose: boolean }) {
  return (
    <section className={`${cardClass} mt-6 max-w-xl p-6`}>
      <h2 className="text-lg font-bold text-[#2B2B2B]">Start today</h2>
      {!canClose ? (
        <p className="mt-1.5 text-sm text-[#777]">Ask someone who can open the day to start it.</p>
      ) : day?.closing ? (
        <>
          <p className="mt-1.5 text-sm text-[#555]">
            Today starts with <strong>{formatPrice(day.closing.countedCash)}</strong>, the cash counted on {day.dateLabel}.
          </p>
          <MoneyForm action={openDayAction} submitLabel="Open the day" />
        </>
      ) : (
        <>
          <p className="mt-1.5 text-sm text-[#555]">
            This is your first day. Count the cash you have now. After this, each day carries on from the one before.
          </p>
          <MoneyForm action={openDayAction} submitLabel="Open the day">
            <AmountField name="startingCash" label="Starting cash (UGX)" hint="Enter 0 if there is none." />
          </MoneyForm>
        </>
      )}
    </section>
  );
}

export default function AccountingToday({ today, day, methods, debts, canClose, canReopen }: Props) {
  const [dialog, setDialog] = useState<"sale" | "expense" | "close" | "reopen" | null>(null);
  const done = () => setDialog(null);
  const isOpen = day !== null && day.closing === null;
  const canStart = day === null || (day.closing !== null && day.date < today);

  return (
    <div>
      <AdminPageHeader
        title="Daily Cash"
        description={
          isOpen ? `${day.dateLabel} is open.`
            : canStart ? "Open the day to start recording sales and expenses."
              : "Today is closed. Come back tomorrow to start the next day."
        }
        actions={
          isOpen ? (
            <>
              <button type="button" onClick={() => setDialog("sale")} className={primaryButton}>+ Record sale</button>
              <button type="button" onClick={() => setDialog("expense")} className={secondaryButton}>+ Record expense</button>
              {canClose ? <button type="button" onClick={() => setDialog("close")} className={secondaryButton}>Close day</button> : null}
            </>
          ) : day && canReopen ? (
            <button type="button" onClick={() => setDialog("reopen")} className={secondaryButton}>Reopen {day.dateLabel}</button>
          ) : null
        }
      />

      {isOpen && day.date < today ? (
        <p role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>{day.dateLabel} was never closed.</strong> Anything you record now is added to that day. Close it first, then open today.
        </p>
      ) : null}

      {debts.count > 0 ? (
        <Link href="/admin/accounting/debtors" className={`${cardClass} mt-5 flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm text-[#444] transition hover:bg-[#FAFAFA]`}>
          <span>
            <strong>{formatPrice(debts.owed)}</strong> still owed on {debts.count} {debts.count === 1 ? "order" : "orders"}
          </span>
          <span className="font-semibold text-tarto-red">See debtors →</span>
        </Link>
      ) : null}

      {canStart ? <StartDay day={day} canClose={canClose} /> : null}

      {day ? (
        <>
          {!isOpen ? <h2 className="mt-8 text-lg font-bold text-[#2B2B2B]">{day.dateLabel}</h2> : null}
          <div className={`${isOpen ? "mt-6" : "mt-3"} grid items-start gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]`}>
            <DayFigures day={day} />
            <EntryList entries={day.entries} canVoid={isOpen} />
          </div>
        </>
      ) : null}

      <AdminDialog open={dialog === "sale"} title="Record sale" description="Money received from a customer." onClose={done}>
        <SaleForm methods={methods} onDone={done} />
      </AdminDialog>
      <AdminDialog open={dialog === "expense"} title="Record expense" description="Money spent by the business." onClose={done}>
        <ExpenseForm methods={methods} onDone={done} />
      </AdminDialog>
      {day ? (
        <>
          <AdminDialog open={dialog === "close"} title={`Close ${day.dateLabel}`} description="Count the cash before you start." onClose={done}>
            <CloseForm day={day} onDone={done} />
          </AdminDialog>
          <AdminDialog open={dialog === "reopen"} title={`Reopen ${day.dateLabel}`} description="Use this to correct a mistake. The day must then be counted and closed again." onClose={done}>
            <MoneyForm action={reopenDayAction} submitLabel="Reopen this day" onDone={done} onCancel={done}>
              <input type="hidden" name="dayId" value={day.id} />
            </MoneyForm>
          </AdminDialog>
        </>
      ) : null}
    </div>
  );
}
