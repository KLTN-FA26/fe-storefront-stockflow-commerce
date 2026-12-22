import { useSyncExternalStore } from "react";

import { DEFAULT_NAME, inkCalled, INKS, NAME_MAX } from "./cup-demo-artwork";

/** What the visitor tries on the opening screen. */
export interface TriedPrint {
  /** The shop's name as typed. */
  name: string;
  /** The picked ink, by its name. */
  ink: string;
}

const KEY = "stockflow.tried-print";
const NOTHING: TriedPrint = { name: DEFAULT_NAME, ink: INKS[0]!.name };

let tried: TriedPrint | undefined;
const listeners = new Set<() => void>();

function read(): TriedPrint {
  if (tried) return tried;
  tried = NOTHING;
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<TriedPrint> | null;
    if (typeof kept?.name === "string" && INKS.some((ink) => ink.name === kept.ink))
      tried = { name: kept.name.slice(0, NAME_MAX), ink: inkCalled(kept.ink ?? "").name };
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
export const isOwn = ({ name, ink }: TriedPrint) =>
  ink !== NOTHING.ink || (name.trim() || DEFAULT_NAME) !== DEFAULT_NAME;
