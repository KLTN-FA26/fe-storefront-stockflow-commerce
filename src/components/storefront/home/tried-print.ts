import { useSyncExternalStore } from "react";

import type { ProductCode } from "@/content/pages/products";

import { DEFAULT_NAME, inkCalled, INKS, NAME_MAX } from "./cup-demo-artwork";
import type { PrintLayout } from "./data/print-facts";
import { QUANTITIES, type Quantity } from "./data/quantities";

/** What the visitor tries on the home page: a print, and further down what it goes on. */
export interface TriedPrint {
  /** The shop's name as typed. */
  name: string;
  /** The picked ink, by its name. */
  ink: string;
  /** The product put in front, the layout it stands in, and the pieces its price was asked for; missing until then. */
  product?: ProductCode | undefined;
  layout?: PrintLayout | undefined;
  quantity?: Quantity | undefined;
}

const KEY = "stockflow.tried-print";
const NOTHING: TriedPrint = { name: DEFAULT_NAME, ink: INKS[0]!.name };

/** Records, so that a product or a layout added to the site cannot be left out here. */
const PRODUCTS: Readonly<Record<ProductCode, true>> = {
  CUP_PAPER_WHITE: true,
  CUP_KRAFT: true,
  CUP_PET: true,
  CUP_PP: true,
  BOWL_KRAFT: true,
  BOX_WHITE: true,
  BAG_KRAFT_BROWN: true,
  BAG_KRAFT_WHITE: true,
};
const LAYOUTS: Readonly<Record<PrintLayout, true>> = {
  ONE_SIDE: true,
  TWO_SIDES: true,
  FULL_WRAP: true,
};
const known = <Name extends string>(names: Readonly<Record<Name, true>>, kept: unknown) =>
  typeof kept === "string" && Object.hasOwn(names, kept) ? (kept as Name) : undefined;

let tried: TriedPrint | undefined;
const listeners = new Set<() => void>();

function read(): TriedPrint {
  if (tried) return tried;
  tried = NOTHING;
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<
      Record<keyof TriedPrint, unknown>
    > | null;
    const ink = INKS.find(({ name }) => name === kept?.ink);
    if (kept && ink && typeof kept.name === "string")
      tried = {
        name: kept.name.slice(0, NAME_MAX),
        ink: ink.name,
        product: known(PRODUCTS, kept.product),
        layout: known(LAYOUTS, kept.layout),
        quantity: QUANTITIES.find((each) => each === kept.quantity),
      };
  } catch {
    // Storage that is closed or holds something else: the page opens with its own name.
  }
  return tried;
}

/**
 * What stands on the picked ink takes it from the page's root (`tone="tried"`, constants/tones.ts), the header too. Until
 * the visitor has changed anything nothing is set there: the page may show its sample in an ink of its own (page-ink.tsx).
 */
function wear() {
  const print = read();
  const root = document.documentElement.style;
  if (!isOwn(print)) {
    root.removeProperty("--tried-ink");
    root.removeProperty("--tried-second");
    return;
  }
  const { colour, second } = inkCalled(print.ink);
  root.setProperty("--tried-ink", colour);
  root.setProperty("--tried-second", second);
}

/** Kept for this tab only, so what was tried goes along to the other pages; never sent. */
export function tryPrint(change: Partial<TriedPrint>) {
  tried = { ...read(), ...change };
  wear();
  try {
    sessionStorage.setItem(KEY, JSON.stringify(tried));
  } catch {
    // It then lasts as long as the page does.
  }
  listeners.forEach((listener) => listener());
}

/** Nothing the visitor tried is left in this browser, and every page shows the site's own sample again. */
export function forget() {
  tried = NOTHING;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Storage that is closed has kept nothing.
  }
  wear();
  // The mark a page is loaded with when the print is the visitor's own (components/wear-tried.tsx).
  delete document.documentElement.dataset.tried;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  if (!listeners.size) wear();
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useTriedPrint = () => useSyncExternalStore(subscribe, read, () => NOTHING);

/** The same outside of a component. */
export const triedPrint = read;

/** Whether the visitor changed anything; until then the other pages show inks of their own. */
export function isOwn({ name, ink }: TriedPrint): boolean {
  return ink !== NOTHING.ink || (name.trim() || DEFAULT_NAME) !== DEFAULT_NAME;
}
