"use client";

import { useEffect, useState } from "react";
import { recordSaleAction, searchOrdersAction } from "@/app/admin/(dashboard)/accounting/actions";
import { AmountField, inputClass, labelClass, MethodField, MoneyForm, newFormId } from "@/components/admin/accounting/fields";
import { formatPrice } from "@/data/cakes";
import { parseAmount } from "@/lib/accounting";
import { todayInKampala } from "@/lib/quote-form";
import type { OrderChoice } from "@/lib/accounting-view";

function OrderPicker({ onChoose }: { onChoose: (order: OrderChoice) => void }) {
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<{ search: string; orders: OrderChoice[]; failed?: boolean } | null>(null);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(async () => {
      try {
        const orders = await searchOrdersAction(search);
        if (current) setResult({ search, orders });
      } catch {
        if (current) setResult({ search, orders: [], failed: true });
      }
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [search]);

  return (
    <div>
      <label htmlFor="order-search" className={labelClass}>Find the order</label>
      <input
        id="order-search"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        // Enter would otherwise send the unfinished sale.
        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
        placeholder="Name, phone or order code"
        autoComplete="off"
        className={inputClass}
      />
      <div aria-live="polite" className="mt-2">
        {!result ? <p className="text-sm text-[#777]">Loading orders...</p> : null}
        {result && result.orders.length === 0 ? (
          <p className="text-sm text-[#777]">
            {result.failed ? "Could not load the orders. Type again to retry." : "No orders found."}
          </p>
        ) : null}
        {result?.orders.length ? (
          <ul className="max-h-56 divide-y divide-[#F0F0F0] overflow-y-auto rounded-xl border border-[#EBEBEB]">
            {result.orders.map((order) => (
              <li key={order.id}>
                <button type="button" onClick={() => onChoose(order)} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-[#F7F7F7]">
                  <span className="font-semibold text-[#2B2B2B]">{order.name}</span>
                  <span className="block text-xs text-[#777]">
                    {order.code} · {order.cake}
                    {order.agreedPrice !== null ? ` · ${formatPrice(order.agreedPrice - order.paid)} left to pay` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

/** Who the walk-in is. Needed when they still owe money, otherwise offered. */
function WalkInFields({ received }: { received: string }) {
  const [paidPart, setPaidPart] = useState(false);
  const [saveDetails, setSaveDetails] = useState(false);
  const [price, setPrice] = useState("");
  const total = parseAmount(price);
  const paid = parseAmount(received);
  const showDetails = paidPart || saveDetails;

  return (
    <>
      <fieldset>
        <legend className={labelClass}>Did they pay everything?</legend>
        <div className="mt-2 flex flex-wrap gap-5 text-sm text-[#444]">
          {([["no", "Paid in full"], ["yes", "Paid part, still owes"]] as const).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input type="radio" name="paidPart" value={value} defaultChecked={value === "no"} onChange={() => setPaidPart(value === "yes")} className="h-4 w-4 accent-tarto-red" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {paidPart ? (
        <div>
          <AmountField name="totalPrice" label="Total price of the cake (UGX)" onChange={setPrice} />
          {total !== null && paid !== null ? (
            <p role="status" className={`mt-1.5 text-sm font-semibold ${total > paid ? "text-[#8A4A12]" : "text-tarto-red"}`}>
              {total > paid ? `They will owe ${formatPrice(total - paid)}.` : "This is not more than they paid. Choose Paid in full, or check the price."}
            </p>
          ) : null}
        </div>
      ) : (
        <label className="flex items-center gap-2.5 text-sm text-[#444]">
          <input type="checkbox" checked={saveDetails} onChange={(event) => setSaveDetails(event.target.checked)} className="h-4 w-4 accent-tarto-red" />
          Save this customer&apos;s name and phone
        </label>
      )}

      {showDetails ? (
        <div className="space-y-4 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] p-4">
          <div>
            <label htmlFor="customerName" className={labelClass}>Customer name</label>
            <input id="customerName" name="customerName" required maxLength={120} autoComplete="off" className={inputClass} />
          </div>
          <div>
            <label htmlFor="customerPhone" className={labelClass}>Phone number</label>
            <input id="customerPhone" name="customerPhone" type="tel" required maxLength={40} autoComplete="off" placeholder="0700 123 456" className={inputClass} />
            <p className="mt-1 text-xs text-[#777]">A returning customer is recognised by this number.</p>
          </div>
          <div>
            <label htmlFor="collectOn" className={labelClass}>Collection date (optional)</label>
            <input id="collectOn" name="collectOn" type="date" min={todayInKampala()} className={inputClass} />
          </div>
        </div>
      ) : null}

      <div>
        <label htmlFor="description" className={labelClass}>{paidPart ? "Which cake?" : "Details (optional)"}</label>
        <input id="description" name="description" required={paidPart} maxLength={191} placeholder="e.g. Red velvet, 1kg" className={inputClass} />
      </div>
    </>
  );
}

export default function SaleForm({ methods, debtor, onDone }: {
  methods: { id: string; name: string }[];
  /** Set when paying off a known balance, so there is nobody to choose. */
  debtor?: OrderChoice;
  onDone: () => void;
}) {
  const [formId] = useState(newFormId);
  const [type, setType] = useState<"walkin" | "order">(debtor ? "order" : "walkin");
  const [order, setOrder] = useState<OrderChoice | null>(debtor ?? null);
  const [received, setReceived] = useState("");
  const balance = order && order.agreedPrice !== null ? order.agreedPrice - order.paid : null;

  return (
    <MoneyForm action={recordSaleAction} submitLabel="Save sale" onDone={onDone} onCancel={onDone}>
      <input type="hidden" name="formId" value={formId} />
      {debtor ? <input type="hidden" name="saleType" value="order" /> : <fieldset>
        <legend className={labelClass}>Who is paying?</legend>
        <div className="mt-2 flex flex-wrap gap-5 text-sm text-[#444]">
          {([["walkin", "Walk-in customer"], ["order", "Customer with an order"]] as const).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input type="radio" name="saleType" value={value} defaultChecked={value === "walkin"} onChange={() => setType(value)} className="h-4 w-4 accent-tarto-red" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>}

      {type === "order" && !order ? <OrderPicker onChoose={setOrder} /> : null}
      {type === "order" && order ? (
        <div className="rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] px-4 py-3 text-sm">
          <input type="hidden" name="orderId" value={order.id} />
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold text-[#2B2B2B]">
              {order.name}
              <span className="block text-xs font-normal text-[#777]">{order.code} · {order.cake}</span>
            </p>
            {!debtor ? <button type="button" onClick={() => setOrder(null)} className="text-sm font-semibold text-tarto-red hover:underline">Change</button> : null}
          </div>
          {balance !== null ? (
            <p className="mt-2 text-[#555]">
              Agreed {formatPrice(order.agreedPrice ?? 0)} · Paid {formatPrice(order.paid)} · <strong>Balance {formatPrice(balance)}</strong>
            </p>
          ) : null}
        </div>
      ) : null}
      {type === "order" && order && order.agreedPrice === null ? (
        <AmountField name="agreedPrice" label="Price agreed with the customer (UGX)" hint="The full price of the order, not just today's payment." />
      ) : null}

      <AmountField name="amount" label="Amount received now (UGX)" onChange={setReceived} />
      <MethodField methods={methods} label="Paid by" />
      {type === "walkin" ? <WalkInFields received={received} /> : (
        <div>
          <label htmlFor="description" className={labelClass}>Details (optional)</label>
          <input id="description" name="description" maxLength={255} placeholder="e.g. Paid by her brother" className={inputClass} />
        </div>
      )}
    </MoneyForm>
  );
}
