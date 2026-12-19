import { MAX_COMPARE } from "@/lib/compare";

/**
 * The compare shortlist as an external store, the same pattern as
 * request-basket-store.ts: state lives in this module (backed by
 * localStorage) and components read it with React's useSyncExternalStore.
 *
 * It keeps a little card data (name, image) next to each slug so the tray
 * can show thumbnails without asking the server.
 */

const KEY = "tarto-compare-v1";

export type CompareItem = { slug: string; name: string; image: string };

export type CompareState = {
  items: CompareItem[];
  /** Message for the shopper, e.g. when the shortlist is full. */
  notice: string;
};

const EMPTY: CompareState = { items: [], notice: "" };

function isValidList(value: unknown): value is CompareItem[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_COMPARE &&
    value.every(
      (i) =>
        i &&
        typeof i.slug === "string" &&
        typeof i.name === "string" &&
        typeof i.image === "string" &&
        i.slug.length <= 191 &&
        i.name.length <= 191 &&
        i.image.length <= 500
    )
  );
}

function load(): CompareState {
  try {
    const saved = localStorage.getItem(KEY);
    const list: unknown = saved ? JSON.parse(saved) : [];
    if (isValidList(list)) return { ...EMPTY, items: list };
  } catch {
    // Private mode or corrupt data: start with an empty shortlist.
  }
  return EMPTY;
}

let state: CompareState | null = null;
const listeners = new Set<() => void>();

function current() {
  state ??= load();
  return state;
}

function commit(next: CompareState) {
  state = next;
  try {
    if (next.items.length) localStorage.setItem(KEY, JSON.stringify(next.items));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage full or blocked: the shortlist still works for this visit.
  }
  listeners.forEach((listener) => listener());
}

// Another tab changed the shortlist: reload it so every tab agrees.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    state = load();
    listeners.forEach((listener) => listener());
  });
}

export const compareStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: current,
  /** The server has no localStorage: it always renders an empty shortlist. */
  getServerSnapshot: () => EMPTY,

  /** Adds the cake, or removes it when it is already in the shortlist. */
  toggle(item: CompareItem) {
    const { items } = current();
    if (items.some((i) => i.slug === item.slug)) {
      commit({ items: items.filter((i) => i.slug !== item.slug), notice: "" });
    } else if (items.length >= MAX_COMPARE) {
      commit({
        items,
        notice: `You can compare up to ${MAX_COMPARE} cakes. Remove one to add another.`,
      });
    } else {
      commit({ items: [...items, item], notice: "" });
    }
  },

  remove(slug: string) {
    const { items } = current();
    commit({ items: items.filter((i) => i.slug !== slug), notice: "" });
  },

  /** Replaces the shortlist, e.g. with the cakes from a shared link. */
  replace(items: CompareItem[]) {
    const next = items.slice(0, MAX_COMPARE);
    const same =
      next.length === current().items.length &&
      next.every((i, n) => i.slug === current().items[n].slug);
    if (!same) commit({ items: next, notice: "" });
  },

  dismissNotice() {
    if (current().notice) commit({ ...current(), notice: "" });
  },

  clear() {
    commit(EMPTY);
  },
};
