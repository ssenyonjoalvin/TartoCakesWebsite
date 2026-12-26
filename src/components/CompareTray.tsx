"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { COMPARE_PATH, MAX_COMPARE, compareHref } from "@/lib/compare";
import { compareStore } from "@/lib/compare-store";

/**
 * Sticky shortlist bar shown while the shopper picks cakes to compare.
 * It sits bottom-left so it never covers the WhatsApp button (bottom-right).
 */
export default function CompareTray() {
  const { items, notice } = useSyncExternalStore(
    compareStore.subscribe,
    compareStore.getSnapshot,
    compareStore.getServerSnapshot
  );
  const pathname = usePathname();

  // Hide the "full" message after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(compareStore.dismissNotice, 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // The compare page already shows the selection in full.
  if (items.length === 0 || pathname === COMPARE_PATH) return null;

  const ready = items.length >= 2;

  return (
    <aside
      aria-label="Cakes to compare"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-20 z-40 rounded-2xl border border-black/10 bg-white p-3 shadow-[0_12px_40px_rgba(0,0,0,0.18)] sm:bottom-6 sm:left-6 sm:right-auto sm:w-[26rem] print:hidden"
    >
      {/* Always in the page, so screen readers notice when the text changes. */}
      <p
        role="status"
        className={notice ? "mb-2 text-xs font-semibold text-tarto-red" : "sr-only"}
      >
        {notice}
      </p>
      <div className="flex items-center gap-3">
        <ul className="flex gap-2">
          {Array.from({ length: MAX_COMPARE }, (_, n) => items[n]).map((item, n) =>
            item ? (
              <li key={item.slug} className="relative h-12 w-12 shrink-0">
                {item.image ? (
                  <Image src={item.image} alt={item.name} fill sizes="48px" className="rounded-lg object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center rounded-lg bg-tarto-cream text-[0.6rem] text-tarto-ink/60">
                    No photo
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => compareStore.remove(item.slug)}
                  aria-label={`Remove ${item.name} from compare`}
                  className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-tarto-ink text-xs leading-none text-white"
                >
                  ×
                </button>
              </li>
            ) : (
              <li
                key={`empty-${n}`}
                aria-hidden
                className="h-12 w-12 shrink-0 rounded-lg border-2 border-dashed border-tarto-ink/15"
              />
            )
          )}
        </ul>
        <div className="ml-auto flex flex-col items-end gap-1">
          {ready ? (
            <ButtonLink href={compareHref(items.map((i) => i.slug))} className="min-h-10 px-4">
              Compare ({items.length})
            </ButtonLink>
          ) : (
            <p className="text-right text-xs font-semibold text-tarto-ink/70">
              Add 1 more cake to compare
            </p>
          )}
          <button
            type="button"
            onClick={compareStore.clear}
            className="text-xs font-semibold text-tarto-ink/60 hover:text-tarto-red"
          >
            Clear
          </button>
        </div>
      </div>
    </aside>
  );
}
