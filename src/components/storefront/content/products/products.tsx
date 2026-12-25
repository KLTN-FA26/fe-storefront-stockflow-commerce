"use client";

import { useState, type ReactNode } from "react";

import { useHydrated } from "@/hooks/use-hydrated";

import { useWorn } from "./worn";

/**
 * The row of products. Somebody who comes from another page of the site with a print of their own finds it bare until
 * theirs is laid on (`data-own`, shelf.module.css); a page loaded anew knows that before React does (`data-tried`).
 */
export function Products({
  className,
  children,
}: {
  className?: string | undefined;
  children: ReactNode;
}) {
  const awake = useHydrated();
  const { ink } = useWorn();
  const [own] = useState(awake && ink !== "");
  return (
    <ul data-own={own || undefined} className={className}>
      {children}
    </ul>
  );
}
