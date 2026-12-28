import { TABLE_PAGE_SIZE } from "@/lib/table-pagination";

export type SearchParams = Record<string, string | string[] | undefined>;

export type PageInfo = {
  page: number;
  totalPages: number;
  total: number;
  from: number;
  to: number;
};

const MAX_SEARCH_LENGTH = 100;

export function textParam(params: SearchParams, key: string) {
  const value = params[key];
  return typeof value === "string" ? value.trim() : "";
}

export function searchParam(params: SearchParams) {
  return textParam(params, "q").slice(0, MAX_SEARCH_LENGTH);
}

/** The page number in the address, or null when there is none or it is invalid. */
export function pageParam(params: SearchParams) {
  const value = textParam(params, "page");
  return /^[1-9]\d{0,6}$/.test(value) ? Number(value) : null;
}

/** Keeps the page inside the available range, so an old link still shows rows. */
export function pageInfo(
  total: number,
  requestedPage: number,
  pageSize = TABLE_PAGE_SIZE
): PageInfo & { skip: number; take: number } {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const skip = (page - 1) * pageSize;
  return {
    page,
    totalPages,
    total,
    from: total === 0 ? 0 : skip + 1,
    to: Math.min(skip + pageSize, total),
    skip,
    take: pageSize,
  };
}
