import Image from "next/image";
import Link from "next/link";
import { compareHref } from "@/lib/compare";
import { formatCakePrice } from "@/lib/pricing";
import type { PublicCake } from "@/lib/public-cakes";

type Props = {
  /** Slugs already being compared. */
  selected: string[];
  suggestions: PublicCake[];
};

/**
 * "Add another cake" cards. They are plain links to the longer compare URL,
 * so they work without JavaScript and with the Back button.
 */
export default function CompareSuggestions({ selected, suggestions }: Props) {
  if (suggestions.length === 0) return null;

  return (
    <section aria-labelledby="compare-add" className="mt-10">
      <h2 id="compare-add" className="text-xl font-bold text-tarto-ink">
        Add another cake
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {suggestions.map((cake) => (
          <li key={cake.slug}>
            <Link
              href={compareHref([...selected, cake.slug])}
              className="flex h-full items-center gap-3 rounded-2xl border border-black/10 bg-white p-3 transition hover:border-tarto-red"
            >
              <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#f7efe3]">
                {cake.image ? (
                  <Image src={cake.image} alt="" fill sizes="64px" className="object-cover" />
                ) : null}
              </span>
              <span className="min-w-0">
                <span className="block font-bold text-tarto-ink">{cake.name}</span>
                <span className="block text-sm text-tarto-ink/70">{formatCakePrice(cake)}</span>
                <span className="mt-1 block text-sm font-bold text-tarto-red">
                  + Add to comparison
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
