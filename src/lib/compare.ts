/**
 * Cake comparison helpers. Pure functions (no React, no Prisma) so the
 * compare page, the tray and the regression tests can all share them.
 */
import { categoryLabels } from "@/data/cakes";
import { formatCakePrice } from "@/lib/pricing";
import type { PublicCake } from "@/lib/public-cakes";

export const MAX_COMPARE = 3;
export const COMPARE_PATH = "/cakes/compare";
/** The compare page heading: it takes focus when the table goes away. */
export const COMPARE_HEADING_ID = "compare-heading";

// Same shape the admin's slugify() produces: lowercase words joined by "-".
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Reads `?ids=a,b,c` into a clean list of slugs: trimmed, slug-shaped,
 * without duplicates and at most MAX_COMPARE long. Anything else in the
 * URL is ignored, so a hand-edited or truncated link never breaks the page.
 */
export function parseCompareIds(raw: string | string[] | undefined): string[] {
  const joined = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const slugs: string[] = [];
  for (const part of joined.split(",")) {
    const slug = part.trim().toLowerCase();
    if (!slug || slug.length > 191 || !SLUG_PATTERN.test(slug)) continue;
    if (!slugs.includes(slug)) slugs.push(slug);
    if (slugs.length === MAX_COMPARE) break;
  }
  return slugs;
}

/**
 * The shareable link for a selection. Slugs are already URL-safe, so the
 * commas stay readable instead of becoming %2C.
 */
export function compareHref(slugs: string[]) {
  return `${COMPARE_PATH}?ids=${parseCompareIds(slugs).join(",")}`;
}

/**
 * Decides what opening a compare link does to the saved shortlist. The URL
 * says what the page shows; the shortlist belongs to the shopper, so it only
 * follows the URL when nothing they saved would be lost.
 *
 * - `kept`: the shortlist without cakes this page found to be gone
 *   (requested in the URL, but unknown or unpublished).
 * - `adopt`: true when every kept cake is also on the page.
 */
export function reconcileShortlist(
  saved: string[],
  requested: string[],
  available: string[]
) {
  const kept = saved.filter(
    (slug) => !requested.includes(slug) || available.includes(slug)
  );
  return { kept, adopt: kept.every((slug) => available.includes(slug)) };
}

export type CompareCake = Pick<
  PublicCake,
  | "slug"
  | "name"
  | "price"
  | "category"
  | "image"
  | "sizes"
  | "flavors"
  | "sizeServings"
  | "description"
  | "occasionName"
  | "reviewSummary"
>;

export type CompareRow = {
  key: "price" | "about" | "occasion" | "sizes" | "flavors" | "rating";
  label: string;
  /** One display value per cake, in the same order as the cakes. */
  values: string[];
  /** True when the cakes don't all share the same value. */
  differs: boolean;
};

const MISSING = "—";

function list(values: string[] | undefined) {
  return values && values.length > 0 ? values.join(", ") : MISSING;
}

/** Cuts long text at a word, e.g. "A soft sponge with…". */
export function shorten(text: string, max = 160) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s.,;:–-]+$/, "")}…`;
}

/** `8"` or, when the admin entered servings, `8" (serves about 20)`. */
export function sizeLabel(size: string, servings: Record<string, number> = {}) {
  return servings[size] ? `${size} (serves about ${servings[size]})` : size;
}

/** Fewer reviews than this say too little to call a cake "Top rated". */
export const MIN_TOP_RATED_REVIEWS = 3;

/**
 * The slug that earns the "Top rated" badge, or null when there is no clear
 * winner. The winner always has the highest average shown on the page, so
 * the badge can't disagree with the stars or the catalogue's rating sort.
 * It also needs enough reviews, another rated cake to beat, and no tie.
 */
export function pickTopRated(
  cakes: Pick<CompareCake, "slug" | "reviewSummary">[]
): string | null {
  const rated = cakes
    .filter((c) => (c.reviewSummary?.count ?? 0) > 0)
    // Compare what shoppers see: averages rounded to one decimal.
    .map((c) => ({ ...c.reviewSummary, slug: c.slug, shown: c.reviewSummary.average.toFixed(1) }))
    .sort((a, b) => b.average - a.average);
  const [best, next] = rated;
  if (!best || !next || best.shown === next.shown) return null;
  return best.count >= MIN_TOP_RATED_REVIEWS ? best.slug : null;
}

/** Same options in another order (or letter case) count as the same. */
function listKey(values: string[] | undefined) {
  const unique = new Set((values ?? []).map((v) => v.trim().toLowerCase()));
  return JSON.stringify([...unique].sort());
}

function rating({ reviewSummary }: CompareCake) {
  const { average = 0, count = 0 } = reviewSummary ?? {};
  if (count === 0) return "No reviews yet";
  return `${average.toFixed(1)} / 5 (${count} ${count === 1 ? "review" : "reviews"})`;
}

/**
 * Turns the selected cakes into table rows: one row per attribute, one
 * value per cake. Missing data shows as "—" so every column lines up.
 */
export function buildCompareRows(cakes: CompareCake[]): CompareRow[] {
  // `keys` replaces `values` when deciding whether a row differs.
  const rows: (Omit<CompareRow, "differs"> & { keys?: string[] })[] = [
    { key: "price", label: "Price", values: cakes.map((c) => formatCakePrice(c)) },
    { key: "about", label: "About", values: cakes.map((c) => c.description || MISSING) },
    // Occasions and categories carry the same names ("Wedding Cakes"), so one
    // row is enough: the occasion, or the category when there is none.
    {
      key: "occasion",
      label: "Occasion",
      values: cakes.map((c) => c.occasionName || categoryLabels[c.category] || MISSING),
    },
    {
      key: "sizes",
      label: "Sizes",
      values: cakes.map((c) => list(c.sizes.map((s) => sizeLabel(s, c.sizeServings)))),
      keys: cakes.map((c) => listKey(c.sizes)),
    },
    {
      key: "flavors",
      label: "Flavours",
      values: cakes.map((c) => list(c.flavors)),
      keys: cakes.map((c) => listKey(c.flavors)),
    },
    { key: "rating", label: "Rating", values: cakes.map(rating) },
  ];
  return rows.map(({ keys, ...row }) => ({
    ...row,
    differs: new Set(keys ?? row.values).size > 1,
  }));
}
