"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { startScrollStops } from "@/components/storefront/scroll-stops";

/** The public pages are scrolled a full screen at a time; each page marks its screens with `data-stop`. */
export function PageStops() {
  const pathname = usePathname();
  useEffect(() => {
    const page = document.querySelector<HTMLElement>("main");
    return page ? startScrollStops(page) : undefined;
  }, [pathname]);
  return null;
}
