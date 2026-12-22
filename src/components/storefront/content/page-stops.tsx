"use client";

import { usePathname } from "next/navigation";

import { ScreenStops } from "@/components/storefront/screen-stops";

/** The public pages are scrolled a full screen at a time; each page marks its screens with `data-stop`. */
export function PageStops() {
  return <ScreenStops key={usePathname()} />;
}
