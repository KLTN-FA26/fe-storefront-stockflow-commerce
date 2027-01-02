"use client";

import { roomUnderHeader, ScreenStops } from "@/components/storefront/screen-stops";
import { SITE_PAGES, TURNED_PAGES } from "@/constants/site-pages";
import { usePagePath } from "@/hooks/use-page-path";

import type { Glide, Stop } from "@/components/storefront/scroll-stops";

/**
 * How a page that is read follows the hand. With stops, one notch of the wheel went a
 * whole screen, the next a few lines, and the last ones before a stop a few pixels: it felt stuck (owner, 22/12/2026).
 */
const reading: Glide = {
  most: () => 1500,
  lands: (to) => to,
  turn: (y, way) => y + way * roomUnderHeader() * 0.85,
  reach: () => null,
};
const none = (): Stop[] => [];

export function PageStops() {
  const pathname = usePagePath();
  // Goods are looked through as in the catalogue: the browser scrolls, nothing trails the hand (owner, 02/01/2027).
  if (pathname === SITE_PAGES.products.href) return null;
  if (TURNED_PAGES.includes(pathname)) return <ScreenStops key={pathname} />;
  return <ScreenStops key={pathname} screens={none} glide={reading} />;
}
