"use client";

import { emsOf } from "@/components/storefront/ems";
import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import { useTriedPrint } from "@/components/storefront/home/tried-print";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

/**
 * Who a paper is made out to: the name the visitor tried on the home page, else `anybody`. The sample's name never
 * stands here, for it is the seller's own. As large as `size` or as the `room` lets a long name be, both counted in
 * `unit`, the length the drawing around it is measured in.
 */
export function Buyer({
  anybody,
  size,
  room,
  unit = "--u",
  className,
}: {
  anybody: string;
  size: number;
  room: number;
  unit?: "--u" | "--s";
  className?: string;
}) {
  const { name } = useTriedPrint();
  const hydrated = useHydrated();
  const tried = name.trim();
  const who = tried && tried !== DEFAULT_NAME ? tried : anybody;
  return (
    <span
      className={cn(
        "heading-page whitespace-nowrap",
        !hydrated && "[[data-tried=own]_&]:invisible",
        className,
      )}
      style={{
        fontSize: `calc(${Math.min(size, room / emsOf(who)).toFixed(2)} * var(${unit}))`,
      }}
    >
      {who}
    </span>
  );
}
