"use client";

import { useActionState } from "react";
import { submitWithoutReset } from "@/components/admin/submitWithoutReset";

type FormState = { error?: string };

export const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#E0E0E0] bg-[#F7F7F7] px-3 py-2.5 text-base outline-none focus:border-tarto-red/40 focus:bg-white sm:text-sm";
export const labelClass = "block text-sm font-semibold text-[#333]";
export const cardClass =
  "rounded-2xl border border-[#EBEBEB] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)]";
export const primaryButton =
  "rounded-xl bg-tarto-red px-4 py-2.5 text-sm font-bold text-white transition hover:bg-tarto-red/90 disabled:opacity-70";
export const secondaryButton =
  "rounded-xl border border-[#E0E0E0] bg-white px-4 py-2.5 text-sm font-semibold text-[#333] transition hover:bg-[#F7F7F7]";

/** A money form: keeps what was typed on an error, and closes when saved. */
export function MoneyForm({
  action,
  submitLabel,
  onDone,
  onCancel,
  children,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  onDone?: () => void;
  onCancel?: () => void;
  children?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await action(prev, formData);
      if (!result.error) onDone?.();
      return result;
    },
    {}
  );

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="mt-5 space-y-4">
      {children}
      {state.error ? (
        <p role="alert" className="rounded-md bg-tarto-red/10 px-3 py-2 text-sm text-tarto-red">
          {state.error}
        </p>
      ) : null}
      <div className="flex items-center gap-3 pt-1">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving..." : submitLabel}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="text-sm font-semibold text-[#777] hover:text-tarto-red">
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function AmountField({
  name,
  label,
  defaultValue,
  hint,
  onChange,
  required = true,
}: {
  name: string;
  label: string;
  defaultValue?: number;
  hint?: string;
  onChange?: (value: string) => void;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={name} className={labelClass}>{label}</label>
      <input
        id={name}
        name={name}
        required={required}
        inputMode="numeric"
        autoComplete="off"
        placeholder="e.g. 50,000"
        defaultValue={defaultValue}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        aria-describedby={hint ? `${name}-hint` : undefined}
        className={inputClass}
      />
      {hint ? <p id={`${name}-hint`} className="mt-1 text-xs text-[#777]">{hint}</p> : null}
    </div>
  );
}

export function MethodField({ methods, label }: { methods: { id: string; name: string }[]; label: string }) {
  return (
    <div>
      <label htmlFor="methodId" className={labelClass}>{label}</label>
      <select id="methodId" name="methodId" required defaultValue="" className={inputClass}>
        <option value="" disabled>Choose a method</option>
        {methods.map((method) => (
          <option key={method.id} value={method.id}>{method.name}</option>
        ))}
      </select>
    </div>
  );
}

/** randomUUID() is missing when a phone opens the site over plain http. */
export function newFormId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`
  );
}
