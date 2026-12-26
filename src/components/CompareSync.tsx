"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { compareHref, reconcileShortlist } from "@/lib/compare";
import { compareStore, type CompareItem } from "@/lib/compare-store";

type Props = {
  /** Every slug in the URL, including cakes that no longer exist. */
  requested: string[];
  /** The cakes from the URL that can be shown. */
  cakes: CompareItem[];
};

/**
 * Keeps the saved shortlist and the compare URL in step. The shortlist
 * follows the URL only when nothing saved would be lost; otherwise (usually
 * a friend's link) it stays as it is and the shopper chooses.
 */
export default function CompareSync({ requested, cakes }: Props) {
  const { items } = useSyncExternalStore(
    compareStore.subscribe,
    compareStore.getSnapshot,
    compareStore.getServerSnapshot
  );
  const [justSaved, setJustSaved] = useState(false);
  const message = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    compareStore.syncWithPage(requested, cakes);
  }, [requested, cakes]);

  const { kept, adopt } = reconcileShortlist(
    items.map((i) => i.slug),
    requested,
    cakes.map((c) => c.slug)
  );
  const separate = !adopt;
  const canSave = cakes.length >= 2;

  function save() {
    compareStore.replace(cakes);
    setJustSaved(true);
    // The button disappears, so hand keyboard focus to the message.
    message.current?.focus();
  }

  const text = separate
    ? canSave
      ? "You're viewing a different comparison. Your own shortlist is unchanged."
      : "Your own shortlist is still saved."
    : justSaved
      ? "Saved. These cakes are now your shortlist."
      : "";

  return (
    <div
      className={
        text
          ? "mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-black/10 bg-white p-4"
          : ""
      }
    >
      {/* Always in the page, so screen readers notice when the text changes. */}
      <p
        ref={message}
        role="status"
        tabIndex={-1}
        className="text-sm font-semibold text-tarto-ink outline-none"
      >
        {text}
      </p>
      {separate ? (
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {canSave ? <Button onClick={save}>Save these cakes</Button> : null}
          {kept.length >= 2 ? (
            <ButtonLink variant="outline" href={compareHref(kept)}>
              Open my shortlist
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
