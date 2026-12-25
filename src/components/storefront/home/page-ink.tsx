"use client";

import { createContext, type ReactNode, useContext } from "react";

import { inkCalled, INKS } from "./cup-demo-artwork";
import { PAGE_INKS } from "./page-inks";
import { isOwn, useTriedPrint } from "./tried-print";

const PageInkContext = createContext<string | undefined>(undefined);

/**
 * The ink a page shows the site's own sample in, so that a visitor who goes from page to page does not meet one and the
 * same print. What they tried themselves goes before it on every page: `tried-print.ts` sets their inks on <html>
 * itself, and that wins over the rule here. The style stands in the page, so it is gone with it.
 */
export function PageInk({ of, children }: { of: keyof typeof PAGE_INKS; children: ReactNode }) {
  const name = PAGE_INKS[of];
  const { colour, second } = inkCalled(name);
  return (
    <PageInkContext value={name}>
      <style>{`:root{--tried-ink:${colour};--tried-second:${second}}`}</style>
      {children}
    </PageInkContext>
  );
}

/** The name of the ink the page's sample is in. */
export const useSampleInk = (): string => useContext(PageInkContext) ?? INKS[0]!.name;

/** The name of the ink the visitor sees: the one they picked, and until they changed anything the sample's. */
export function useShownInk(): string {
  const tried = useTriedPrint();
  const sample = useSampleInk();
  return isOwn(tried) ? tried.ink : sample;
}
