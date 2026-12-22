import { useSyncExternalStore } from "react";

import { DEFAULT_NAME, INKS, NAME_MAX } from "./cup-demo-artwork";

/** What the visitor tries on the opening screen. */
export interface TriedPrint {
  /** The shop's name as typed. */
  name: string;
  /** The picked ink, a place in `INKS`. */
  swatch: number;
}

const KEY = "stockflow.tried-print";
const NOTHING: TriedPrint = { name: DEFAULT_NAME, swatch: 0 };

let tried: TriedPrint | undefined;
const listeners = new Set<() => void>();

function read(): TriedPrint {
  if (tried) return tried;
  tried = NOTHING;
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<TriedPrint> | null;
    if (typeof kept?.name === "string" && typeof kept.swatch === "number" && INKS[kept.swatch])
      tried = { name: kept.name.slice(0, NAME_MAX), swatch: kept.swatch };
  } catch {
    // Storage that is closed or holds something else: the page opens with its own name.
  }
  return tried;
}

/** Kept for this tab only, so the name goes along to the other pages; never sent. */
export function tryPrint(change: Partial<TriedPrint>) {
  tried = { ...read(), ...change };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(tried));
  } catch {
    // It then lasts as long as the page does.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useTriedPrint = () => useSyncExternalStore(subscribe, read, () => NOTHING);

/** Whether the visitor changed anything; until then the other pages show inks of their own. */
export const isOwn = ({ name, swatch }: TriedPrint) =>
  swatch !== NOTHING.swatch || (name.trim() || DEFAULT_NAME) !== DEFAULT_NAME;
