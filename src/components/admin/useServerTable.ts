"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAdminSearch } from "@/components/admin/AdminSearch";

const TYPING_PAUSE_MS = 300;

/** Further filters that only some tables have. Empty ones are left out. */
type ExtraFilters = Record<string, string>;

/** The address query for a table view. Default values are left out. */
export function tableQuery(view: {
  filter: string;
  search: string;
  page?: number;
  extra?: ExtraFilters;
}) {
  const params = new URLSearchParams();
  if (view.search) params.set("q", view.search);
  if (view.filter !== "all") params.set("status", view.filter);
  for (const [key, value] of Object.entries(view.extra ?? {})) {
    if (value) params.set(key, value);
  }
  if (view.page && view.page > 1) params.set("page", String(view.page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * Keeps a table's search, filter and page in the address, so the server sends
 * only the rows on screen and Back, refresh and shared links keep the view.
 */
export function useServerTable(
  filter: string,
  search: string,
  extra?: ExtraFilters
) {
  const router = useRouter();
  const pathname = usePathname();
  const { query, setQuery } = useAdminSearch();
  const [pending, startTransition] = useTransition();
  // The view asked for last. While a page is loading the address still holds the
  // old view, so a second quick change must build on this one instead.
  const latest = useRef({ filter, search, extra });
  const mounted = useRef(false);

  useEffect(() => {
    if (!pending) latest.current = { filter, search, extra };
  }, [pending, filter, search, extra]);

  // The search box lives in the page header. Show the search from the address.
  useEffect(() => {
    setQuery(latest.current.search);
  }, [setQuery]);

  useEffect(() => {
    // The first run still holds the text from before this table opened.
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const next = query.trim();
    if (next === latest.current.search) return;

    // Wait for a pause in typing instead of asking the server per letter.
    const timer = window.setTimeout(() => {
      latest.current = { ...latest.current, search: next };
      const address = `${pathname}${tableQuery(latest.current)}`;
      startTransition(() => router.replace(address, { scroll: false }));
    }, TYPING_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [query, pathname, router]);

  function open(view: { filter?: string; page?: number; extra?: ExtraFilters }) {
    latest.current = {
      filter: view.filter ?? latest.current.filter,
      search: query.trim(),
      extra: { ...latest.current.extra, ...view.extra },
    };
    const address = `${pathname}${tableQuery({ ...latest.current, page: view.page })}`;
    startTransition(() => router.push(address, { scroll: false }));
  }

  return {
    pending,
    setFilter: (next: string) => open({ filter: next }),
    /** Changes only the filters given, and keeps the others. */
    setExtra: (next: ExtraFilters) => open({ extra: next }),
    setPage: (page: number) => open({ page }),
  };
}
