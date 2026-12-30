"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { ConfirmDialog } from "@/components/admin/ConfirmDeleteForm";

export type RowAction = { label: string; danger?: boolean } & (
  | { onSelect: () => void }
  | { href: string }
  | {
      /** A server action, with the values it reads from the form. */
      action: (formData: FormData) => void | Promise<void>;
      fields: Record<string, string>;
      /** Asks this question first. For anything that cannot be undone. */
      confirm?: string;
    }
);

const GAP = 6;
const EDGE = 12;
const itemClass = "block w-full px-4 py-2 text-left text-sm outline-none hover:bg-[#F5F5F5] focus-visible:bg-[#F5F5F5]";

/** The "···" at the end of a row. */
export default function RowMenu({ label, actions }: { label: string; actions: RowAction[] }) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<{ question: string; run: () => void } | null>(null);
  const [pending, startTransition] = useTransition();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Placed by hand, because the table scrolls sideways and would cut it off.
  // It follows its button: closing on scroll would shut it at the end of the
  // swipe that brings the button into view on a phone.
  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const menu = menuRef.current;
      const trigger = triggerRef.current?.getBoundingClientRect();
      if (!menu || !trigger) return;
      const below = trigger.bottom + GAP;
      const fitsBelow = below + menu.offsetHeight <= window.innerHeight - EDGE;
      const top = fitsBelow ? below : trigger.top - GAP - menu.offsetHeight;
      const left = Math.min(trigger.right, window.innerWidth - EDGE) - menu.offsetWidth;
      menu.style.top = `${Math.max(EDGE, top)}px`;
      menu.style.left = `${Math.max(EDGE, left)}px`;
    }
    place();
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  function closeAndReturn() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      closeAndReturn();
      return;
    }
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const current = items.indexOf(document.activeElement as HTMLElement);
    items[(current + step + items.length) % items.length]?.focus();
  }

  function choose(item: Exclude<RowAction, { href: string }>) {
    closeAndReturn();
    if ("onSelect" in item) {
      item.onSelect();
      return;
    }
    const run = () => {
      const formData = new FormData();
      for (const [name, value] of Object.entries(item.fields)) formData.set(name, value);
      startTransition(async () => {
        await item.action(formData);
      });
    };
    if (item.confirm) setAsking({ question: item.confirm, run });
    else run();
  }

  return (
    <div className="flex justify-end">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={pending}
        onClick={() => setOpen(true)}
        className="rounded-lg p-2 text-[#555] transition hover:bg-[#E8E8EB] disabled:opacity-40"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>

      {open
        ? createPortal(
            <>
              <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
              <div
                ref={menuRef}
                role="menu"
                aria-label={`Actions for ${label}`}
                onKeyDown={onKeyDown}
                className="fixed z-50 min-w-[170px] rounded-xl border border-[#E2E2E5] bg-white py-1 shadow-[0_12px_40px_rgba(0,0,0,0.12)]"
              >
                {actions.map((item) => {
                  const className = `${itemClass} ${item.danger ? "text-tarto-red" : "text-[#444]"}`;
                  if (!("href" in item)) {
                    return (
                      <button key={item.label} type="button" role="menuitem" onClick={() => choose(item)} className={className}>
                        {item.label}
                      </button>
                    );
                  }
                  return item.href.startsWith("/") ? (
                    <Link key={item.label} href={item.href} role="menuitem" onClick={() => setOpen(false)} className={className}>
                      {item.label}
                    </Link>
                  ) : (
                    <a key={item.label} href={item.href} role="menuitem" onClick={() => setOpen(false)} className={className}>
                      {item.label}
                    </a>
                  );
                })}
              </div>
            </>,
            document.body
          )
        : null}

      {asking
        ? createPortal(
            <ConfirmDialog
              open
              message={asking.question}
              onCancel={() => setAsking(null)}
              onConfirm={() => {
                setAsking(null);
                asking.run();
              }}
            />,
            document.body
          )
        : null}
    </div>
  );
}
