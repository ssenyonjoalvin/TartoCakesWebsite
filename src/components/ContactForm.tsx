"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type ReactNode,
} from "react";
import type { RequestCake } from "@/lib/request-basket";
import { useSearchParams } from "next/navigation";
import {
  submitQuoteRequest,
  type QuoteFormState,
} from "@/app/(site)/contact/actions";
import { Button } from "@/components/ui/Button";
import FilePreview from "@/components/FilePreview";
import { shrinkPhotos } from "@/lib/shrink-photo";
import { FieldError, errorProps, focusFirstError } from "@/components/ui/FieldError";
import { CUSTOM_CAKE, HONEYPOT_FIELD, OTHER_OCCASION, todayInKampala } from "@/lib/quote-form";

const initialState: QuoteFormState = {};
const MAX_REFERENCE_IMAGES = 3;
const MAX_REFERENCE_BYTES = 5 * 1024 * 1024;
const ALLOWED_REFERENCE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

// Visual order of fields, used to focus the first error after a failed submit.
const FIELD_ORDER = [
  "requestItems", "size", "flavor", "occasionId", "occasionOther",
  "name", "phone", "email", "eventDate",
  "message", "referenceImages", "notes", "deliveryLocation",
] as const;

/**
 * Wizard steps (used when the form is shown in the request panel).
 * `fields` lists the inputs each step owns, so an error on any of them —
 * from the browser check or from the server — can send the customer back
 * to the step where they can fix it.
 */
const STEPS = [
  { title: "Cakes", fields: ["requestItems", "cakeType", "size", "flavor", "message"] },
  { title: "Your details", fields: ["occasionId", "occasionOther", "name", "phone", "email", "eventDate"] },
  { title: "Design", fields: ["referenceImages", "notes"] },
  { title: "Delivery & review", fields: ["deliveryMethod", "deliveryLocation"] },
] as const;
const LAST_STEP = STEPS.length - 1;

type Errors = Record<string, string | undefined>;

const PHONE_PATTERN = /^[+\d\s().-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fieldClass =
  "mt-1.5 min-h-11 w-full rounded-md border border-tarto-ink/15 bg-tarto-cream px-3 py-2.5 text-base outline-none focus:border-tarto-red focus:ring-2 focus:ring-tarto-red/25 sm:text-sm";

type CakeOption = {
  name: string;
  slug?: string;
};

type OccasionOption = {
  id: string;
  name: string;
};

type Props = {
  basketItems?: RequestCake[];
  /** The cake editor, shown as step 1 of the wizard. */
  cakesStep?: ReactNode;
  /** Adds a blank cake; shown on the cakes step's bottom row. */
  onAddCake?: () => void;
  /** False when the basket is full. */
  canAddCake?: boolean;
  /** Change this number to send the wizard back to step 1 (e.g. on reopen). */
  resetSignal?: number;
  cakes?: CakeOption[];
  occasions?: OccasionOption[];
  sizes?: string[];
  flavors?: string[];
};

type Review = {
  occasion: string;
  name: string;
  phone: string;
  email: string;
  eventDate: string;
};

type Rule = (get: (key: string) => string, items: RequestCake[]) => string | undefined;

/**
 * Browser-side rules, one per field. They mirror the server rules in
 * contact/actions.ts so customers see problems as they go; the server still
 * validates everything on submit.
 */
const RULES: Record<string, Rule> = {
  requestItems: (_get, items) => {
    if (items.length === 0) return "Add at least one cake to continue.";
    if (items.some((i) => !i.cakeName.trim() || !i.size.trim() || !i.flavor.trim())) {
      return "Please choose a cake type, size and flavour for every cake.";
    }
    if (items.some((i) => !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 100)) {
      return "Cake quantities must be whole numbers from 1 to 100.";
    }
  },
  occasionId: (get) => (get("occasionId") ? undefined : "Please select an occasion."),
  occasionOther: (get) =>
    get("occasionId") === OTHER_OCCASION && !get("occasionOther")
      ? "Please tell us what the occasion is."
      : undefined,
  name: (get) => (get("name").length < 2 ? "Please enter your name." : undefined),
  phone: (get) => {
    const phone = get("phone");
    if (!phone) return "Please enter your phone number.";
    const digits = phone.replace(/\D/g, "").length;
    if (!PHONE_PATTERN.test(phone) || digits < 9 || digits > 15) {
      return "Please enter a valid phone number.";
    }
  },
  email: (get) => {
    const email = get("email");
    if (email && !EMAIL_PATTERN.test(email)) return "Please enter a valid email address.";
  },
  eventDate: (get) => {
    const eventDate = get("eventDate");
    if (!eventDate) return "Please choose when you need the cake.";
    // ISO dates (YYYY-MM-DD) compare correctly as plain strings.
    if (eventDate < todayInKampala()) return "The date cannot be in the past.";
  },
  deliveryLocation: (get) =>
    get("deliveryMethod") === "delivery" && !get("deliveryLocation")
      ? "Please tell us where to deliver."
      : undefined,
};

/** Changing one field can make another valid or invalid. */
const DEPENDENTS: Record<string, string[]> = {
  occasionId: ["occasionOther"],
  deliveryMethod: ["deliveryLocation"],
};

function reader(data: FormData) {
  return (key: string) => String(data.get(key) ?? "").trim();
}

/**
 * Checks every field a step owns. Valid fields map to `undefined`, so
 * merging the result also clears errors that have since been fixed.
 */
function validateStep(step: number, data: FormData, items: RequestCake[]): Errors {
  const get = reader(data);
  const errors: Errors = {};
  for (const field of STEPS[step].fields) {
    const rule = RULES[field];
    if (rule) errors[field] = rule(get, items);
  }
  return errors;
}

function firstStepWithError(errors: Errors) {
  return STEPS.findIndex((s) => s.fields.some((f) => errors[f]));
}

function formatDate(iso: string) {
  if (!iso) return "";
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

export default function ContactForm({
  basketItems,
  cakesStep,
  onAddCake,
  canAddCake = true,
  resetSignal,
  cakes = [],
  occasions = [],
  sizes = [],
  flavors = [],
}: Props) {
  const searchParams = useSearchParams();
  const presetCake = searchParams.get("cake") ?? "";
  const presetSize = searchParams.get("size") ?? "";
  const presetFlavor = searchParams.get("flavor") ?? "";
  const presetOccasion = searchParams.get("occasion") ?? "";
  const wizard = !!basketItems;

  const [state, formAction, pending] = useActionState(
    submitQuoteRequest,
    initialState
  );
  const [deliveryMethod, setDeliveryMethod] = useState("pickup");
  const [occasionChoice, setOccasionChoice] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [referenceError, setReferenceError] = useState<string | undefined>();
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const [step, setStep] = useState(0);
  const [clientErrors, setClientErrors] = useState<Errors>({});
  const [review, setReview] = useState<Review | null>(null);
  // What to focus once a step is visible: its heading, or the first bad field.
  const [focusRequest, setFocusRequest] = useState<{
    step: number;
    target: "heading" | Errors;
  } | null>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const cakesStepRef = useRef<HTMLDivElement>(null);
  const stepHeadingRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const errors: Errors = { ...(state.fieldErrors ?? {}), ...clientErrors };

  // A server error may belong to a field on an earlier step: go there first.
  // (State is adjusted during render when the result changes, rather than in
  // an effect, so React doesn't render twice.)
  const [seenFieldErrors, setSeenFieldErrors] = useState(state.fieldErrors);
  if (state.fieldErrors !== seenFieldErrors) {
    setSeenFieldErrors(state.fieldErrors);
    if (state.fieldErrors) {
      let target = step;
      if (wizard) {
        const bad = firstStepWithError(state.fieldErrors);
        if (bad >= 0) target = bad;
        setStep(target);
        setClientErrors({});
      }
      setFocusRequest({ step: target, target: state.fieldErrors });
    }
  }

  // While the cake list shows an error, re-check it whenever the cakes change.
  const [seenItems, setSeenItems] = useState(basketItems);
  if (basketItems !== seenItems) {
    setSeenItems(basketItems);
    if (errors.requestItems) {
      setClientErrors((current) => ({
        ...current,
        requestItems: RULES.requestItems(() => "", basketItems ?? []),
      }));
    }
  }

  // Reopening the panel starts the wizard again from the cakes step.
  const [seenResetSignal, setSeenResetSignal] = useState(resetSignal);
  if (resetSignal !== seenResetSignal) {
    setSeenResetSignal(resetSignal);
    setStep(0);
    setClientErrors({});
  }

  // Runs after the step change has rendered, so the target is no longer hidden.
  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.target === "heading") {
      stepHeadingRefs.current[focusRequest.step]?.focus();
    } else {
      focusFirstError(FIELD_ORDER, focusRequest.target);
    }
  }, [focusRequest]);

  useEffect(() => {
    if (!referenceInputRef.current) return;
    const dataTransfer = new DataTransfer();
    referenceFiles.forEach((file) => dataTransfer.items.add(file));
    referenceInputRef.current.files = dataTransfer.files;
  }, [referenceFiles]);

  const cakeOptions = useMemo(() => {
    const names = cakes.map((cake) => cake.name);
    // "Custom Cake" always has its own <option> below; don't add it twice.
    if (presetCake && presetCake !== CUSTOM_CAKE && !names.includes(presetCake)) {
      return [presetCake, ...names];
    }
    return names;
  }, [cakes, presetCake]);

  const sizeOptions = useMemo(() => {
    if (presetSize && !sizes.includes(presetSize)) {
      return [presetSize, ...sizes];
    }
    return sizes;
  }, [sizes, presetSize]);

  const flavorOptions = useMemo(() => {
    if (presetFlavor && !flavors.includes(presetFlavor)) {
      return [presetFlavor, ...flavors];
    }
    return flavors;
  }, [flavors, presetFlavor]);

  const defaultOccasionId = useMemo(() => {
    if (!presetOccasion) return "";
    const match = occasions.find(
      (item) =>
        item.id === presetOccasion ||
        item.name.toLowerCase() === presetOccasion.toLowerCase()
    );
    return match?.id ?? "";
  }, [occasions, presetOccasion]);

  const selectedOccasion = occasionChoice || defaultOccasionId;
  const showOther = selectedOccasion === OTHER_OCCASION;

  async function addReferenceFiles(incoming: FileList | File[]) {
    const list = Array.from(incoming).filter((file) => file.size > 0);
    if (list.length === 0) return;

    if (list.some((file) => !ALLOWED_REFERENCE_TYPES.has(file.type))) {
      setReferenceError("Only JPG, PNG, WEBP, or GIF photos are allowed.");
      return;
    }

    const remaining = MAX_REFERENCE_IMAGES - referenceFiles.length;
    if (remaining <= 0) {
      setReferenceError(`You can attach up to ${MAX_REFERENCE_IMAGES} photos.`);
      return;
    }

    setPreparingPhotos(true);
    const accepted = await shrinkPhotos(list.slice(0, remaining));
    setPreparingPhotos(false);

    // Checked after shrinking, so large phone photos are welcome.
    if (accepted.some((file) => file.size > MAX_REFERENCE_BYTES)) {
      setReferenceError("This photo is too large. Please choose one under 5MB.");
      return;
    }
    setReferenceError(
      list.length > remaining
        ? `You can attach up to ${MAX_REFERENCE_IMAGES} photos.`
        : undefined
    );
    setReferenceFiles((current) => [...current, ...accepted]);
  }

  function removeReferenceFile(index: number) {
    setReferenceFiles((current) => current.filter((_, i) => i !== index));
    setReferenceError(undefined);
  }

  function goToStep(next: number) {
    setStep(next);
    setFocusRequest({ step: next, target: "heading" });
    // The drawer's inner box scrolls: show the new step from its top.
    formRef.current?.closest("[data-drawer-scroll]")?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function captureReview(data: FormData) {
    const get = (key: string) => String(data.get(key) ?? "").trim();
    const occasionId = get("occasionId");
    setReview({
      occasion:
        occasionId === OTHER_OCCASION
          ? get("occasionOther")
          : occasions.find((o) => o.id === occasionId)?.name ?? "",
      name: get("name"),
      phone: get("phone"),
      email: get("email"),
      eventDate: get("eventDate"),
    });
  }

  /** Validates `steps`; on failure shows the errors on the first bad step. */
  function checkSteps(steps: number[], data: FormData) {
    const found: Errors = {};
    for (const s of steps) Object.assign(found, validateStep(s, data, basketItems ?? []));
    setClientErrors((current) => ({ ...current, ...found }));
    const bad = firstStepWithError(found);
    if (bad < 0) return true;
    setStep(bad);
    setFocusRequest({ step: bad, target: found });
    return false;
  }

  /** Re-checks the given fields and shows (or clears) their errors. */
  function checkFields(fields: string[]) {
    if (!formRef.current) return;
    const get = reader(new FormData(formRef.current));
    const found: Errors = {};
    for (const field of fields) {
      const rule = RULES[field];
      if (rule) found[field] = rule(get, basketItems ?? []);
    }
    setClientErrors((current) => ({ ...current, ...found }));
  }

  // "Reward early, punish late": a field is first checked when the customer
  // leaves it, so nobody sees an error while still typing. Once a field shows
  // an error, it is re-checked on every change so the error goes away as
  // soon as it is fixed.
  function handleBlur(event: FocusEvent<HTMLFormElement>) {
    const target = event.target as HTMLElement & { name?: string };
    // Leaving one cake's box (not moving inside it) checks the cake list.
    const cake = target.closest("fieldset");
    if (cake && cakesStepRef.current?.contains(cake)) {
      if (!cake.contains(event.relatedTarget as Node | null)) checkFields(["requestItems"]);
      return;
    }
    if (target.name && RULES[target.name]) checkFields([target.name]);
  }

  function handleChange(event: ChangeEvent<HTMLFormElement>) {
    const name = (event.target as HTMLElement & { name?: string }).name;
    if (!name) return;
    const fields = [name, ...(DEPENDENTS[name] ?? [])].filter((f) => errors[f]);
    if (fields.length) checkFields(fields);
  }

  function goNext() {
    if (!formRef.current) return;
    const data = new FormData(formRef.current);
    if (!checkSteps([step], data)) return;
    const next = Math.min(step + 1, LAST_STEP);
    if (next === LAST_STEP) captureReview(data);
    goToStep(next);
  }

  const stepHidden = (index: number) => wizard && step !== index;
  const stepHeading = (index: number) =>
    wizard ? (
      <h3
        ref={(el) => {
          stepHeadingRefs.current[index] = el;
        }}
        tabIndex={-1}
        // The cakes step's heading is hidden visually but kept for screen
        // readers, and as the focus target when going Back to it.
        className={index === 0 ? "sr-only" : "text-lg font-bold text-tarto-ink outline-none"}
      >
        {STEPS[index].title}
      </h3>
    ) : null;
  const totalCakes = (basketItems ?? []).reduce((n, i) => n + i.quantity, 0);

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onBlur={handleBlur}
      onChange={handleChange}
      onSubmit={(event) => {
        // Submitting manually (instead of letting <form action> do it) stops
        // React 19 from resetting the form, so a validation error doesn't
        // wipe what the customer typed or the photos they attached.
        event.preventDefault();
        if (preparingPhotos) return;
        // Enter in a text field submits the form: before the last step,
        // treat it as "Next" instead.
        if (wizard && step < LAST_STEP) {
          goNext();
          return;
        }
        const formData = new FormData(event.currentTarget);
        if (basketItems) {
          if (!checkSteps(STEPS.map((_, i) => i), formData)) return;
          formData.set("requestItems", JSON.stringify(basketItems));
          formData.set("cakeType", basketItems[0]?.cakeName ?? "");
          formData.set("size", basketItems[0]?.size ?? "");
          formData.set("flavor", basketItems[0]?.flavor ?? "");
          formData.set("message", basketItems[0]?.wording ?? "");
        }
        startTransition(() => formAction(formData));
      }}
      className={wizard ? "mt-5 space-y-5" : "mt-6 space-y-4"}
    >
      {/* Honeypot: hidden from people and screen readers, filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={HONEYPOT_FIELD}>Leave this empty</label>
        <input id={HONEYPOT_FIELD} name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
      </div>

      {wizard ? (
        <nav aria-label="Request progress">
          <p className="text-xs font-semibold uppercase tracking-wide text-tarto-ink/60">
            Step {step + 1} of {STEPS.length}
          </p>
          <ol className="mt-2 grid grid-cols-4 gap-2">
            {STEPS.map((s, index) => {
              const done = index < step;
              const current = index === step;
              return (
                <li key={s.title}>
                  <button
                    type="button"
                    disabled={!done}
                    onClick={() => goToStep(index)}
                    aria-current={current ? "step" : undefined}
                    className="group w-full text-left disabled:cursor-default"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition ${
                        done || current ? "bg-tarto-red" : "bg-tarto-ink/15"
                      } ${done ? "group-hover:bg-tarto-red/70" : ""}`}
                    />
                    <span
                      className={`mt-1.5 hidden text-xs sm:block ${
                        current
                          ? "font-bold text-tarto-ink"
                          : done
                            ? "font-semibold text-tarto-red group-hover:underline"
                            : "text-tarto-ink/50"
                      }`}
                    >
                      {s.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      <div hidden={stepHidden(0)} className="space-y-4">
        {stepHeading(0)}
        {wizard ? <div ref={cakesStepRef} className="space-y-4">{cakesStep}</div> : null}
        {wizard ? (
          <div id="requestItems" tabIndex={-1} className="outline-none">
            <FieldError id="requestItems" message={errors.requestItems} />
          </div>
        ) : null}
      <div hidden={!!basketItems}>
      <div>
        <label htmlFor="cakeType" className="text-sm font-semibold text-tarto-ink">
          Cake type
        </label>
        <select
          id="cakeType"
          name="cakeType"
          defaultValue={presetCake}
          className={fieldClass}
        >
          <option value="">Choose a cake...</option>
          {cakeOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
          <option value={CUSTOM_CAKE}>{CUSTOM_CAKE}</option>
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="size" className="text-sm font-semibold text-tarto-ink">
            Size
          </label>
          <select
            id="size"
            name="size"
            required
            defaultValue={presetSize}
            className={fieldClass}
            {...errorProps("size", errors.size)}
          >
            <option value="">Select size...</option>
            {sizeOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <FieldError id="size" message={errors.size} />
        </div>
        <div>
          <label htmlFor="flavor" className="text-sm font-semibold text-tarto-ink">
            Flavour
          </label>
          <select
            id="flavor"
            name="flavor"
            required
            defaultValue={presetFlavor}
            className={fieldClass}
            {...errorProps("flavor", errors.flavor)}
          >
            <option value="">Select flavour...</option>
            {flavorOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <FieldError id="flavor" message={errors.flavor} />
        </div>
      </div>
      </div>
      <div hidden={!!basketItems}>
        <label htmlFor="message" className="text-sm font-semibold text-tarto-ink">
          Words on the cake
        </label>
        <textarea
          id="message"
          name="message"
          rows={3}
          maxLength={120}
          placeholder="e.g. Happy Birthday Sarah"
          className={fieldClass}
          {...errorProps("message", errors.message, "message-help")}
        />
        <p id="message-help" className="mt-1 text-xs text-tarto-ink/70">
          The inscription you want written on the cake. Leave blank if none.
        </p>
        <FieldError id="message" message={errors.message} />
      </div>
      </div>

      <div hidden={stepHidden(1)} className="space-y-4">
        {stepHeading(1)}
        <div>
          <label htmlFor="occasionId" className="text-sm font-semibold text-tarto-ink">
            Occasion
          </label>
          <select
            id="occasionId"
            name="occasionId"
            required
            value={selectedOccasion}
            onChange={(event) => setOccasionChoice(event.target.value)}
            className={fieldClass}
            {...errorProps("occasionId", errors.occasionId)}
          >
            <option value="">Select occasion...</option>
            {occasions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
            <option value={OTHER_OCCASION}>Other (please specify)</option>
          </select>
          <FieldError id="occasionId" message={errors.occasionId} />
        </div>
      {showOther ? (
        <div>
          <label
            htmlFor="occasionOther"
            className="text-sm font-semibold text-tarto-ink"
          >
            Tell us the occasion
          </label>
          <input
            id="occasionOther"
            name="occasionOther"
            required
            maxLength={120}
            placeholder="e.g. Graduation, Baby shower, Corporate launch..."
            className={fieldClass}
            {...errorProps("occasionOther", errors.occasionOther)}
          />
          <FieldError id="occasionOther" message={errors.occasionOther} />
        </div>
      ) : null}
      <div>
        <label htmlFor="name" className="text-sm font-semibold text-tarto-ink">
          Name (required)
        </label>
        <input
          id="name"
          name="name"
          maxLength={100}
          autoComplete="name"
          required
          className={fieldClass}
          {...errorProps("name", errors.name)}
        />
        <FieldError id="name" message={errors.name} />
      </div>
      <div>
        <label htmlFor="phone" className="text-sm font-semibold text-tarto-ink">
          Phone Number (required)
        </label>
        <input
          id="phone"
          name="phone"
          maxLength={40}
          type="tel"
          autoComplete="tel"
          required
          className={fieldClass}
          {...errorProps("phone", errors.phone)}
        />
        <FieldError id="phone" message={errors.phone} />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-semibold text-tarto-ink">
          Email (optional)
        </label>
        <input
          id="email"
          name="email"
          maxLength={191}
          type="email"
          autoComplete="email"
          className={fieldClass}
          {...errorProps("email", errors.email)}
        />
        <FieldError id="email" message={errors.email} />
      </div>
        <div>
          <label htmlFor="eventDate" className="text-sm font-semibold text-tarto-ink">
            When do you need the cake?
          </label>
          <input
            id="eventDate"
            name="eventDate"
            type="date"
            required
            min={todayInKampala()}
            className={fieldClass}
            {...errorProps("eventDate", errors.eventDate, "eventDate-help")}
          />
          <p id="eventDate-help" className="mt-1 text-xs text-tarto-ink/70">
            Event date, or the day you want the cake ready.
          </p>
          <FieldError id="eventDate" message={errors.eventDate} />
        </div>
      </div>

      <div hidden={stepHidden(2)} className="space-y-4">
        {stepHeading(2)}
      <div>
        <p className="text-sm font-semibold text-tarto-ink">
          Cake photo{" "}
          <span className="font-normal text-tarto-ink/60">(optional)</span>
        </p>
        <p id="referenceImages-help" className="mt-1 text-xs text-tarto-ink/70">
          Have a picture of the cake you want? Attach it so we can match the
          design. Up to {MAX_REFERENCE_IMAGES} photos.
        </p>
        <input
          ref={referenceInputRef}
          id="referenceImages-input"
          name="referenceImages"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            addReferenceFiles(event.target.files ?? []);
            event.target.value = "";
          }}
        />
        <button
          id="referenceImages"
          type="button"
          onClick={() => referenceInputRef.current?.click()}
          disabled={preparingPhotos}
          className="mt-2.5 inline-flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-tarto-ink/20 bg-tarto-cream px-3 py-8 text-sm font-semibold text-tarto-ink transition hover:border-tarto-red/40 hover:bg-white"
          {...errorProps(
            "referenceImages",
            errors.referenceImages,
            "referenceImages-help"
          )}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6 fill-none stroke-current stroke-2"
            aria-hidden
          >
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <circle cx="9" cy="11" r="2" />
            <path d="m21 16-5-5-7 7" />
          </svg>
          {preparingPhotos
            ? "Preparing photos..."
            : referenceFiles.length > 0
              ? "Add another photo"
              : "Attach cake photos"}
        </button>
        {referenceFiles.length > 0 ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {referenceFiles.map((file, index) => (
              <div
                key={`${file.name}-${file.lastModified}-${index}`}
                className="relative overflow-hidden rounded-lg bg-tarto-cream"
              >
                <FilePreview
                  file={file}
                  className="h-24 w-full object-cover"
                />
                <button
                  type="button"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => removeReferenceFile(index)}
                  className="absolute right-1.5 top-1.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-tarto-red shadow-sm"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        ) : null}
        {referenceError ? (
          <p className="mt-1.5 text-sm font-medium text-tarto-red" role="alert">
            {referenceError}
          </p>
        ) : null}
        <FieldError id="referenceImages" message={errors.referenceImages} />
      </div>

      <div>
        <label htmlFor="notes" className="text-sm font-semibold text-tarto-ink">
          Comments for the team{" "}
          <span className="font-normal text-tarto-ink/60">(optional)</span>
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={4}
          maxLength={1000}
          placeholder="Allergies, delivery notes, colour preferences, or anything else we should know..."
          className={fieldClass}
          {...errorProps("notes", errors.notes, "notes-help")}
        />
        <p id="notes-help" className="mt-1 text-xs text-tarto-ink/70">
          Share extra details, questions, or special requests. Leave blank if none.
        </p>
        <FieldError id="notes" message={errors.notes} />
      </div>
        {wizard ? (
          <p className="text-xs text-tarto-ink/60">
            Photos are not saved in your draft, so reattach them if you refresh the page.
          </p>
        ) : null}
      </div>

      {wizard ? (
        <div hidden={stepHidden(3)} className="space-y-4">
          {stepHeading(3)}
          <div>
            <label htmlFor="deliveryMethod" className="text-sm font-semibold text-tarto-ink">
              Pickup or delivery
            </label>
            <select
              id="deliveryMethod"
              name="deliveryMethod"
              className={fieldClass}
              value={deliveryMethod}
              onChange={(e) => setDeliveryMethod(e.target.value)}
            >
              <option value="pickup">Pickup</option>
              <option value="delivery">Delivery</option>
            </select>
          </div>
          {deliveryMethod === "delivery" ? (
            <div>
              <label htmlFor="deliveryLocation" className="text-sm font-semibold text-tarto-ink">
                Delivery location (required)
              </label>
              <input
                id="deliveryLocation"
                name="deliveryLocation"
                maxLength={255}
                placeholder="e.g. Muyenga, near the main gate"
                className={fieldClass}
                {...errorProps("deliveryLocation", errors.deliveryLocation)}
              />
              <FieldError id="deliveryLocation" message={errors.deliveryLocation} />
            </div>
          ) : null}

          <section aria-labelledby="review-title" className="rounded-xl border border-tarto-ink/10 bg-tarto-cream/60 p-4 text-sm">
            <h4 id="review-title" className="font-bold text-tarto-ink">
              Review your request
            </h4>
            <dl className="mt-3 space-y-3">
              <div>
                <dt className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-tarto-ink/60">
                  Cakes ({totalCakes})
                  <button type="button" onClick={() => goToStep(0)} className="normal-case tracking-normal text-tarto-red hover:underline">
                    Edit
                  </button>
                </dt>
                <dd>
                  <ul className="mt-1 space-y-1 text-tarto-ink">
                    {(basketItems ?? []).map((item, index) => (
                      <li key={index}>
                        {item.quantity} × {item.cakeName} · {item.size} · {item.flavor}
                        {item.wording ? <span className="text-tarto-ink/70"> · “{item.wording}”</span> : null}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
              {review ? (
                <div>
                  <dt className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-tarto-ink/60">
                    Your details
                    <button type="button" onClick={() => goToStep(1)} className="normal-case tracking-normal text-tarto-red hover:underline">
                      Edit
                    </button>
                  </dt>
                  <dd className="mt-1 text-tarto-ink">
                    <p>{review.name} · {review.phone}{review.email ? ` · ${review.email}` : ""}</p>
                    <p>
                      {review.occasion ? `${review.occasion} · ` : ""}
                      Needed {formatDate(review.eventDate)}
                    </p>
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-tarto-ink/60">
                  Photos
                  <button type="button" onClick={() => goToStep(2)} className="normal-case tracking-normal text-tarto-red hover:underline">
                    Edit
                  </button>
                </dt>
                <dd className="mt-1 text-tarto-ink">
                  {referenceFiles.length
                    ? `${referenceFiles.length} attached`
                    : "None attached"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      ) : null}

      {state.error ? (
        <p className="rounded-md bg-tarto-red/10 px-3 py-2 text-sm text-tarto-red" role="alert">
          {state.error}
        </p>
      ) : null}

      {wizard ? (
        <div className="flex items-center gap-3 border-t border-tarto-ink/10 pt-5">
          {step > 0 ? (
            <Button variant="outline" onClick={() => goToStep(step - 1)}>
              Back
            </Button>
          ) : onAddCake ? (
            <Button variant="outline" onClick={onAddCake} disabled={!canAddCake} className="whitespace-nowrap">
              {/* Short labels on phones so the row stays on one line. */}
              <span className="sm:hidden">+ Add cake</span>
              <span className="hidden sm:inline">Add another cake</span>
            </Button>
          ) : null}
          {step < LAST_STEP ? (
            // A submit button, so Enter in a field moves on; onSubmit turns
            // it into "Next" until the last step.
            <Button key="next" type="submit" className="ml-auto whitespace-nowrap" disabled={preparingPhotos}>
              <span className="sm:hidden">Next</span>
              <span className="hidden sm:inline">Next: {STEPS[step + 1].title}</span>
            </Button>
          ) : (
            <Button key="send" type="submit" className="ml-auto" disabled={pending} size="lg">
              {pending ? "Sending..." : "Send Quote Request"}
            </Button>
          )}
        </div>
      ) : (
        <Button type="submit" disabled={pending || preparingPhotos} fullWidth size="lg">
          {pending ? "Sending..." : "Send Quote Request"}
        </Button>
      )}
    </form>
  );
}
