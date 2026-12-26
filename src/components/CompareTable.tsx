"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import CompareOptions, { type Picks } from "@/components/CompareOptions";
import StarRating from "@/components/StarRating";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { Button, buttonClasses } from "@/components/ui/Button";
import {
  COMPARE_HEADING_ID,
  buildCompareRows,
  compareHref,
  pickTopRated,
  type CompareCake,
} from "@/lib/compare";
import { compareStore } from "@/lib/compare-store";
import { formatCakePrice } from "@/lib/pricing";
import { buildWhatsAppCompareMessage, whatsAppLink } from "@/lib/whatsapp";

type Props = {
  cakes: CompareCake[];
  /** Absolute link to this comparison, built on the server. */
  shareUrl: string;
  /** Admin-configured; "" hides the "Ask Tarto" button. */
  whatsappNumber: string;
};

export default function CompareTable({ cakes, shareUrl, whatsappNumber }: Props) {
  const router = useRouter();
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [copied, setCopied] = useState(false);
  const [picks, setPicks] = useState<Record<string, Partial<Picks>>>({});

  // The URL is the source of truth, but it only changes once the server has
  // answered. Until then, hide the removed column straight away.
  const [visible, hide] = useOptimistic(cakes, (list, slug: string) =>
    list.filter((c) => c.slug !== slug)
  );

  // Removing a column removes the focused button with it. Move focus to the
  // button that takes its place instead of losing it to the top of the page.
  const table = useRef<HTMLTableElement>(null);
  const focusColumn = useRef<number | null>(null);
  useEffect(() => {
    if (focusColumn.current === null) return;
    const buttons = table.current?.querySelectorAll<HTMLElement>("[data-remove]");
    buttons?.[Math.min(focusColumn.current, buttons.length - 1)]?.focus();
    focusColumn.current = null;
  }, [visible.length]);

  const rows = buildCompareRows(visible);
  const shown = onlyDifferences ? rows.filter((row) => row.differs) : rows;
  const slugs = visible.map((c) => c.slug);

  const topRated = pickTopRated(visible);

  /** The shopper's choices; a cake with a single option has it chosen already. */
  function picksFor({ slug, sizes, flavors }: CompareCake): Picks {
    return {
      size: picks[slug]?.size ?? (sizes.length === 1 ? sizes[0] : ""),
      flavor: picks[slug]?.flavor ?? (flavors.length === 1 ? flavors[0] : ""),
    };
  }

  // RequestBasket intercepts /contact?cake=… links and opens the drawer.
  function requestHref(cake: CompareCake) {
    const { size, flavor } = picksFor(cake);
    const params = new URLSearchParams({ cake: cake.name });
    if (size) params.set("size", size);
    if (flavor) params.set("flavor", flavor);
    return `/contact?${params}`;
  }

  function remove(slug: string) {
    const left = slugs.filter((s) => s !== slug);
    compareStore.removeFromPage(slug, slugs);
    // Below two cakes the page swaps the table for a message.
    if (left.length < 2) document.getElementById(COMPARE_HEADING_ID)?.focus();
    else focusColumn.current = slugs.indexOf(slug);
    startTransition(() => {
      hide(slug);
      router.replace(compareHref(left), { scroll: false });
    });
  }

  const shareText = `Which cake do you like best? ${cakes.map((c) => c.name).join(" vs ")}`;

  async function share() {
    const url = shareUrl;
    const text = shareText;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Compare cakes – Tarto", text, url });
        return;
      } catch (error) {
        // The shopper closed the share sheet: leave their clipboard alone.
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Sharing is blocked here: fall back to copying the link.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  // wa.me without a number lets the shopper pick who to send it to.
  const whatsAppShare = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;

  return (
    <div>
      {/* One row at every width: labels shorten on phones so nothing wraps. */}
      <div className="mb-5 flex items-center gap-2 sm:gap-3">
        <label className="inline-flex min-w-0 cursor-pointer items-center gap-2 text-sm font-semibold leading-tight text-tarto-ink">
          <input
            type="checkbox"
            checked={onlyDifferences}
            onChange={(e) => setOnlyDifferences(e.target.checked)}
            className="h-4 w-4 shrink-0 accent-tarto-red"
          />
          <span>
            <span className="hidden sm:inline">Show only </span>
            <span className="sm:hidden">Only </span>
            differences
          </span>
        </label>
        <div className="ml-auto flex shrink-0 gap-2">
          <Button
            variant="outline"
            onClick={share}
            aria-label={copied ? "Link copied" : "Share this comparison"}
            className="px-3 min-[360px]:px-4 sm:px-5"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {copied ? <path d="m5 12 5 5 9-10" /> : <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />}
            </svg>
            {/* Icon only on the narrowest phones, so the toolbar stays on one row. */}
            <span className="hidden min-[360px]:inline">{copied ? "Copied" : "Share"}</span>
          </Button>
          <a
            href={whatsAppShare}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Send to a friend on WhatsApp"
            className={buttonClasses({ variant: "whatsapp", className: "px-3 min-[360px]:px-4 sm:px-5" })}
          >
            <WhatsAppIcon className="h-4 w-4 shrink-0" />
            <span>
              Send<span className="hidden sm:inline"> to a friend</span>
            </span>
          </a>
        </div>
      </div>

      {/* Two cakes fit on a phone. Three scroll sideways; the attribute column stays pinned. */}
      <div className="overflow-x-auto rounded-2xl border border-black/10 bg-white">
        <table
          ref={table}
          className={`w-full table-fixed border-collapse text-sm ${visible.length > 2 ? "min-w-[36rem]" : ""}`}
        >
          <caption className="sr-only">Side-by-side comparison of {visible.length} cakes</caption>
          <colgroup>
            <col className="w-[5.75rem] sm:w-40" />
            {visible.map((cake) => (
              <col key={cake.slug} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <td className="sticky left-0 z-10 bg-white" />
              {visible.map((cake) => (
                <th key={cake.slug} scope="col" className="p-2 sm:p-3 text-left align-top font-normal">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[#f7efe3]">
                    {cake.image ? (
                      <Image
                        src={cake.image}
                        alt={cake.name}
                        fill
                        sizes="(max-width: 640px) 60vw, 30vw"
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-xs text-tarto-ink/50">
                        Photo coming soon
                      </span>
                    )}
                    <button
                      type="button"
                      data-remove
                      onClick={() => remove(cake.slug)}
                      aria-label={`Remove ${cake.name} from the comparison`}
                      className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-lg leading-none text-tarto-ink shadow hover:bg-tarto-red hover:text-white"
                    >
                      ×
                    </button>
                  </div>
                  <Link
                    href={`/cakes/${cake.slug}`}
                    className="mt-3 block break-words text-sm font-bold text-tarto-ink hover:text-tarto-red sm:text-base"
                  >
                    {cake.name}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={visible.length + 1} className="p-6 text-center text-tarto-ink/70">
                  These cakes share the same details. The photos are the difference!
                </td>
              </tr>
            ) : (
              shown.map((row) => (
                <tr key={row.key} className="border-t border-black/5">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-white p-2 text-left align-top text-[0.7rem] font-bold uppercase sm:p-3 sm:text-xs sm:tracking-wide text-tarto-ink/60"
                  >
                    {row.label}
                  </th>
                  {row.values.map((value, n) => (
                    <td
                      key={visible[n].slug}
                      className={`break-words p-2 align-top text-tarto-ink sm:p-3 ${row.key === "price" ? "font-bold text-tarto-red" : ""} ${row.differs && !onlyDifferences ? "bg-tarto-cream/60" : ""}`}
                    >
                      {row.key === "rating" && (visible[n].reviewSummary?.count ?? 0) > 0 ? (
                        <span className="flex flex-col gap-1">
                          <StarRating value={visible[n].reviewSummary.average} />
                          <span className="text-xs text-tarto-ink/70">{value}</span>
                          {visible[n].slug === topRated ? (
                            <span className="self-start rounded-full bg-tarto-yellow px-2 py-0.5 text-xs font-bold text-tarto-ink">
                              Top rated
                            </span>
                          ) : null}
                        </span>
                      ) : row.key === "about" ? (
                        <span className="line-clamp-5 sm:line-clamp-none">{value}</span>
                      ) : (
                        value
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
            <tr className="border-t border-black/5">
              <td className="sticky left-0 z-10 bg-white" />
              {visible.map((cake) => (
                <td key={cake.slug} className="p-2 align-top sm:p-3">
                  <CompareOptions
                    cake={cake}
                    picks={picksFor(cake)}
                    onPick={(key, value) =>
                      setPicks((all) => ({ ...all, [cake.slug]: { ...all[cake.slug], [key]: value } }))
                    }
                  />
                  {/* Side by side when the column is wide enough; stacks in narrow phone columns. */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={requestHref(cake)}
                      className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-tarto-red px-2 text-center sm:w-auto sm:px-3.5 text-xs font-bold text-white transition hover:bg-tarto-red/90"
                    >
                      <svg viewBox="0 0 24 24" className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 7h12l-1 13H7L6 7Z" />
                        <path d="M9 7V6a3 3 0 0 1 6 0v1" />
                      </svg>
                      Request this cake
                    </Link>
                    <Link
                      href={`/cakes/${cake.slug}`}
                      className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-black/15 bg-white px-2 sm:w-auto sm:px-3.5 text-xs font-semibold text-tarto-ink transition hover:border-tarto-ink"
                    >
                      View details
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14m-5-5 5 5-5 5" />
                      </svg>
                    </Link>
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {whatsappNumber ? (
        <div className="mt-6 flex flex-col items-center gap-3 text-center">
          <p className="text-tarto-ink/70">Can&apos;t decide? We&apos;re happy to help you choose.</p>
          <a
            href={whatsAppLink(
              whatsappNumber,
              buildWhatsAppCompareMessage(
                visible.map((cake) => ({
                  name: cake.name,
                  listedPrice: formatCakePrice(cake),
                  ...picksFor(cake),
                })),
                shareUrl
              )
            )}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "whatsapp", size: "lg" })}
          >
            <WhatsAppIcon />
            Ask Tarto on WhatsApp
          </a>
        </div>
      ) : null}
    </div>
  );
}
