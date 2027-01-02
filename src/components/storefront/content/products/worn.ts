"use client";

import { DEFAULT_NAME, inkCalled } from "@/components/storefront/home/cup-demo-artwork";
import { isOwn, useTriedPrint } from "@/components/storefront/home/tried-print";

/** What the products wear: the sample's name, each in an ink of its own, until the visitor has tried a print of theirs. */
export function useWorn(): { name: string; colour: string | null } {
  const tried = useTriedPrint();
  if (!isOwn(tried)) return { name: DEFAULT_NAME, colour: null };
  return { name: tried.name.trim() || DEFAULT_NAME, colour: inkCalled(tried.ink).colour };
}
