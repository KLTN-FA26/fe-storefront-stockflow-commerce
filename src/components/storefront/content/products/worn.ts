import { useSyncExternalStore } from "react";

import { DEFAULT_NAME, inkCalled } from "@/components/storefront/home/cup-demo-artwork";
import { isOwn, tryPrint, useTriedPrint } from "@/components/storefront/home/tried-print";

let picked = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * Picks an ink for all products. The first on offer is the one every visitor starts with (home/tried-print.ts), so that
 * it was picked on purpose is remembered here.
 */
export function pickInk(ink: string) {
  picked = true;
  tryPrint({ ink });
  listeners.forEach((listener) => listener());
}

/**
 * What the products wear: the sample's name, each in an ink of its own, until the visitor has typed a name or picked an
 * ink; then all of them theirs. `ink` is empty until then.
 */
export function useWorn(): { name: string; ink: string; colour: string | null } {
  const tried = useTriedPrint();
  const chosen = useSyncExternalStore(
    subscribe,
    () => picked,
    () => false,
  );
  if (!chosen && !isOwn(tried)) return { name: DEFAULT_NAME, ink: "", colour: null };
  const { name, colour } = inkCalled(tried.ink);
  return { name: tried.name.trim() || DEFAULT_NAME, ink: name, colour };
}
