"use client";

import { usePathname } from "next/navigation";

import { roomUnderHeader, ScreenStops } from "@/components/storefront/screen-stops";
import { SITE_PAGES } from "@/constants/site-pages";

import type { Glide, Stop } from "@/components/storefront/scroll-stops";

/** The pages made of whole screens, each marked with `data-stop`: they are turned a screen at a time. */
const SHOWN: readonly string[] = [
  SITE_PAGES.products,
  SITE_PAGES.printMethods,
  SITE_PAGES.materials,
  SITE_PAGES.orderProcess,
  SITE_PAGES.contact,
].map(({ href }) => href);

/**
 * Every other page is there to be read and follows the hand all the way. With stops, one notch of the wheel went a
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
  const pathname = usePathname();
  if (SHOWN.includes(pathname)) return <ScreenStops key={pathname} />;
  return <ScreenStops key={pathname} screens={none} glide={reading} />;
}
