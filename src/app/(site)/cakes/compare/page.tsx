import type { Metadata } from "next";
import CompareSuggestions from "@/components/CompareSuggestions";
import CompareSync from "@/components/CompareSync";
import CompareTable from "@/components/CompareTable";
import { ButtonLink } from "@/components/ui/Button";
import {
  COMPARE_HEADING_ID,
  MAX_COMPARE,
  compareHref,
  parseCompareIds,
  shorten,
  type CompareCake,
} from "@/lib/compare";
import { comparisonPreview } from "@/lib/link-preview";
import { getPublishedCakes, relatedCakes } from "@/lib/public-cakes";
import { getSiteSettings } from "@/lib/site-settings";
import { absoluteUrl } from "@/lib/site-url";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [allCakes, params] = await Promise.all([getPublishedCakes(), searchParams]);
  const cakes = parseCompareIds(params.ids).flatMap(
    (slug) => allCakes.find((cake) => cake.slug === slug) ?? []
  );
  const preview = comparisonPreview(cakes);
  // Every comparison is a different URL; keep them out of search results.
  // There is no canonical link: it could point preview tools at another page.
  const robots = { index: false, follow: true };

  if (!preview) {
    return {
      title: "Compare Cakes",
      description: "See your shortlisted Tarto cakes side by side.",
      robots,
    };
  }

  const { title, image } = preview;
  const description =
    "Which one would you choose? See prices, sizes and flavours side by side.";
  return {
    title,
    description,
    robots,
    // This replaces the root layout's openGraph, so repeat what it needs.
    openGraph: {
      type: "website",
      siteName: "Tarto Cakes UG",
      locale: "en_UG",
      title,
      description,
      url: compareHref(cakes.map((cake) => cake.slug)),
      images: image ?? {
        url: "/images/chocolate-layered-cake.jpg",
        alt: "Chocolate layer cake by Tarto Cakes UG",
      },
    },
  };
}

export default async function ComparePage({ searchParams }: Props) {
  const [allCakes, params, { whatsappNumber }] = await Promise.all([
    getPublishedCakes(),
    searchParams,
    getSiteSettings(),
  ]);

  // Keep the order from the URL, and silently drop unknown or unpublished cakes.
  const bySlug = new Map(allCakes.map((cake) => [cake.slug, cake]));
  const requested = parseCompareIds(params.ids);
  const cakes: CompareCake[] = requested.flatMap((slug) => {
    const cake = bySlug.get(slug);
    if (!cake) return [];
    // Pass only what the table shows, not the whole cake record.
    const { name, price, category, image, sizes, sizeServings, flavors, occasionName, reviewSummary } = cake;
    const description = shorten(cake.description);
    return [{ slug, name, price, category, image, sizes, sizeServings, flavors, occasionName, reviewSummary, description }];
  });

  // With a free slot, suggest cakes like the first one.
  const slugs = cakes.map((cake) => cake.slug);
  const first = bySlug.get(slugs[0]);
  const suggestions =
    first && slugs.length < MAX_COMPARE
      ? relatedCakes(allCakes, first, allCakes.length)
          .filter((cake) => !slugs.includes(cake.slug))
          .slice(0, 3)
      : [];

  return (
    <section className="bg-tarto-cream py-8 lg:py-12">
      <div className="site-container">
        <h1
          id={COMPARE_HEADING_ID}
          tabIndex={-1}
          className="text-center text-3xl font-bold tracking-tight text-tarto-ink outline-none sm:text-4xl"
        >
          Compare Cakes
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-center text-tarto-ink/70">
          See your favourite designs side by side, share them with the people helping you
          decide, then request the one you love.
        </p>

        <div className="mt-8">
          <CompareSync
            requested={requested}
            cakes={cakes.map(({ slug, name, image }) => ({ slug, name, image }))}
          />
          {cakes.length >= 2 ? (
            <CompareTable
              cakes={cakes}
              shareUrl={absoluteUrl(compareHref(slugs))}
              whatsappNumber={whatsappNumber}
            />
          ) : (
            <div className="rounded-2xl border border-black/10 bg-white p-8 text-center">
              <p className="text-lg font-bold text-tarto-ink">
                {cakes.length === 1
                  ? `Only ${cakes[0].name} is left. Pick at least one more cake to compare.`
                  : "Pick at least two cakes to compare."}
              </p>
              <p className="mt-2 text-sm text-tarto-ink/70">
                Tap “Compare” on any cake in the catalogue, then open your shortlist.
              </p>
              <ButtonLink href="/cakes" className="mt-5">
                Browse cakes
              </ButtonLink>
            </div>
          )}
          <CompareSuggestions selected={slugs} suggestions={suggestions} />
        </div>
      </div>
    </section>
  );
}
