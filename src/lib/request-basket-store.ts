import type { RequestCake } from "@/lib/request-basket";

/**
 * The cake request basket as an external store: the state lives in this
 * module (backed by localStorage) and components read it through
 * React's useSyncExternalStore. That keeps localStorage out of useState +
 * useEffect, so the draft is loaded once and every reader stays in sync.
 */

const KEY = "tarto-request-v1";
export const MAX_REQUEST_ITEMS = 20;

export type BasketState = {
  items: RequestCake[];
  /** Message for the customer, e.g. when the basket is full. */
  notice: string;
  /** Goes up each time the panel opens, so the wizard can start over. */
  opens: number;
};

const EMPTY: BasketState = { items: [], notice: "", opens: 0 };

export const blankCake = (): RequestCake => ({
  cakeName: "Custom Cake",
  size: "",
  flavor: "",
  quantity: 1,
  wording: "",
});

function isValidDraft(draft: unknown): draft is RequestCake[] {
  return (
    Array.isArray(draft) &&
    draft.length <= MAX_REQUEST_ITEMS &&
    draft.every(
      (i) =>
        i &&
        ["cakeName", "size", "flavor", "wording"].every(
          (k) => typeof i[k] === "string" && i[k].length <= 191
        ) &&
        Number.isInteger(i.quantity) &&
        i.quantity >= 1 &&
        i.quantity <= 100
    )
  );
}

function load(): BasketState {
  try {
    const saved = localStorage.getItem(KEY);
    const draft: unknown = saved ? JSON.parse(saved) : [];
    if (isValidDraft(draft)) return { ...EMPTY, items: draft };
  } catch {
    // Private mode or a corrupt draft: start with an empty basket.
  }
  return EMPTY;
}

// Loaded lazily on first read in the browser (never on the server).
let state: BasketState | null = null;
const listeners = new Set<() => void>();

function current() {
  state ??= load();
  return state;
}

function commit(next: BasketState) {
  state = next;
  try {
    if (next.items.length) localStorage.setItem(KEY, JSON.stringify(next.items));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage full or blocked: the basket still works for this visit.
  }
  listeners.forEach((listener) => listener());
}

export const requestBasket = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: current,
  /** The server has no localStorage: it always renders an empty basket. */
  getServerSnapshot: () => EMPTY,

  setItems(update: (items: RequestCake[]) => RequestCake[]) {
    const s = current();
    commit({ ...s, items: update(s.items) });
  },

  /** Opens the panel, adding `cake` (or merging it into a matching line). */
  open(cake?: RequestCake) {
    const s = current();
    const opened = { ...s, notice: "", opens: s.opens + 1 };
    if (!cake) {
      commit({ ...opened, items: s.items.length ? s.items : [blankCake()] });
      return;
    }
    const index = s.items.findIndex(
      (i) =>
        i.cakeName === cake.cakeName &&
        i.size === cake.size &&
        i.flavor === cake.flavor &&
        !i.wording
    );
    if (index >= 0) {
      commit({
        ...opened,
        items: s.items.map((i, n) =>
          n === index ? { ...i, quantity: Math.min(100, i.quantity + 1) } : i
        ),
      });
    } else if (s.items.length >= MAX_REQUEST_ITEMS) {
      commit({ ...opened, notice: `You can include up to ${MAX_REQUEST_ITEMS} cake selections.` });
    } else {
      commit({ ...opened, items: [...s.items, cake] });
    }
  },

  clear() {
    commit({ ...current(), items: [], notice: "" });
  },
};
