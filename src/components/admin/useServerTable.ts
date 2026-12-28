"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAdminSearch } from "@/components/admin/AdminSearch";

const TYPING_PAUSE_MS = 300;

/** The address query for a table view. Default values are left out. */
export function tableQuery(view: { filter: string; search: string; page?: number }) {
  const params = new URLSearchParams();
  if (view.search) params.set("q", view.search);
  if (view.filter !== "all") params.set("status", view.filter);
  if (view.page && view.page > 1) params.set("page", String(view.page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * Keeps a table's search, filter and page in the address, so the server sends
 * only the rows on screen and Back, refresh and shared links keep the view.
 */
export function useServerTable(filter: string, search: string) {
  const router = useRouter();
  const pathname = usePathname();
  const { query, setQuery } = useAdminSearch();
  const [pending, startTransition] = useTransition();
  const applied = useRef({ filter, search });
  const mounted = useRef(false);

  useEffect(() => {
    applied.current = { filter, search };
  }, [filter, search]);

  // The search box lives in the page header. Show the search from the address.
  useEffect(() => {
    setQuery(applied.current.search);
  }, [setQuery]);

  useEffect(() => {
    // The first run still holds the text from before this table opened.
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const next = query.trim();
    if (next === applied.current.search) return;

    // Wait for a pause in typing instead of asking the server per letter.
    const timer = window.setTimeout(() => {
      startTransition(() => {
        router.replace(
          `${pathname}${tableQuery({ filter: applied.current.filter, search: next })}`,
          { scroll: false }
        );
      });
    }, TYPING_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [query, pathname, router]);

  function open(view: { filter?: string; page?: number }) {
    startTransition(() => {
      router.push(
        `${pathname}${tableQuery({ filter: view.filter ?? filter, search: query.trim(), page: view.page })}`,
        { scroll: false }
      );
    });
  }

  return {
    pending,
    setFilter: (next: string) => open({ filter: next }),
    setPage: (page: number) => open({ page }),
  };
}
