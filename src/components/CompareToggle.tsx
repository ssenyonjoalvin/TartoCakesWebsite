"use client";

import { useSyncExternalStore } from "react";
import { compareStore, type CompareItem } from "@/lib/compare-store";

type Props = {
  cake: CompareItem;
  /** "chip" sits on a card photo; "inline" sits next to other buttons. */
  variant?: "chip" | "inline";
  className?: string;
};

/**
 * A "Compare" checkbox. The whole pill is the <label>, so tapping anywhere
 * on it ticks the box (a bare checkbox is too small for a thumb).
 */
export default function CompareToggle({ cake, variant = "chip", className = "" }: Props) {
  const { items } = useSyncExternalStore(
    compareStore.subscribe,
    compareStore.getSnapshot,
    compareStore.getServerSnapshot
  );
  const added = items.some((i) => i.slug === cake.slug);

  const look =
    variant === "chip"
      ? "min-h-9 min-w-9 justify-center px-2.5 text-xs shadow-sm"
      : "min-h-11 border-2 px-5 text-sm";
  const colors = added
    ? "border-tarto-ink bg-tarto-ink text-white"
    : variant === "chip"
      ? "bg-white/95 text-tarto-ink hover:bg-tarto-yellow"
      : "border-tarto-ink/20 bg-white text-tarto-ink hover:border-tarto-ink";

  // On a card photo, mouse users see just the checkbox and "Compare" slides
  // out on hover or keyboard focus (Alibaba-style). Touch screens have no
  // hover, so there the word always shows; it also stays once ticked.
  const collapsible = variant === "chip" && !added;
  const word = collapsible
    ? "ml-2 max-w-24 overflow-hidden whitespace-nowrap transition-[max-width,margin,opacity] duration-200 motion-reduce:transition-none [@media(hover:hover)]:[label:not(:hover):not(:has(:focus-visible))_&]:ml-0 [@media(hover:hover)]:[label:not(:hover):not(:has(:focus-visible))_&]:max-w-0 [@media(hover:hover)]:[label:not(:hover):not(:has(:focus-visible))_&]:opacity-0"
    : "ml-2";

  return (
    <label
      className={`inline-flex cursor-pointer select-none items-center rounded-full font-bold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tarto-red has-[:focus-visible]:ring-offset-2 ${look} ${colors} ${className}`}
    >
      {/*
        Controlled input: React sets `checked` from the store, not from the
        click. When the shortlist is full the store refuses the cake, so the
        box goes back to unchecked and the tray explains why.
      */}
      <input
        type="checkbox"
        checked={added}
        onChange={() => compareStore.toggle(cake)}
        className="h-4 w-4 shrink-0 cursor-pointer accent-tarto-red"
      />
      <span aria-hidden className={word}>
        Compare
      </span>
      {/* Screen readers always hear the full name, even while the word is tucked away. */}
      <span className="sr-only">Compare {cake.name}</span>
    </label>
  );
}
