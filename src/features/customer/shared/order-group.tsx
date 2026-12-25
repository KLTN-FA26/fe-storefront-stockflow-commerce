"use client";

import Link from "next/link";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { useSeen } from "@/hooks/use-seen";
import { cn } from "@/lib/cn";

import { GoodsName, isNamed, useGoods } from "./goods";

import type { ReactNode } from "react";

const columns =
  "grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-5 @[52rem]:grid-cols-[7.5rem_minmax(0,1fr)] @[52rem]:gap-x-7";
const picture = "h-20 rounded-[var(--r-sm)] @[52rem]:h-32";
const blank = "bg-bg-muted animate-pulse motion-reduce:animate-none";

/**
 * What belongs to one order, its payments or its invoices, under its goods: the customer knows a deal by its cup, not by
 * its number. The goods come from the order itself, once the group is near the window.
 */
export function OrderGroup({
  id,
  orderId,
  orderNumber,
  href,
  links,
  level: Heading = "h2",
  children,
}: {
  /** Of the heading, which names the group. */
  id: string;
  orderId: string;
  orderNumber: string;
  href: string;
  /** What else there is to open about the order, beside its number. */
  links?: ReactNode;
  /** One lower where the group stands under a heading of its own. */
  level?: "h2" | "h3";
  children: ReactNode;
}) {
  const [ref, seen] = useSeen<HTMLElement>();
  const goods = useGoods(orderId, seen);
  const numbered = isNamed(goods);
  return (
    // The same goods may be in several orders: the number tells one group from another.
    <section ref={ref} aria-labelledby={numbered ? `${id} ${id}-number` : id} className={columns}>
      <GoodsPicture
        {...goods.picture}
        // On a very large window everything is drawn larger (the root's own size grows with it).
        sizes="(min-width: 2200px) 180px, 120px"
        className={picture}
      />
      <div className="min-w-0">
        <Heading id={id} className="text-read line-clamp-2 font-semibold text-pretty">
          <Link href={href} className="py-0.5 underline-offset-4 hover:underline">
            <GoodsName goods={goods} orderNumber={orderNumber} />
          </Link>
        </Heading>
        <p className="text-note text-ink-secondary mb-3 flex flex-wrap gap-x-4 tabular-nums empty:hidden">
          {numbered ? <span id={`${id}-number`}>Đơn {orderNumber}</span> : null}
          {links}
        </p>
        {children}
      </div>
    </section>
  );
}

/** Groups while they are read, in the shape they will have. */
export function OrderGroupsSkeleton({ label, groups = 3 }: { label: string; groups?: number }) {
  const bar = cn(blank, "block rounded-[var(--r-sm)]");
  return (
    <div role="status" aria-label={label} className="space-y-10">
      {Array.from({ length: groups }, (_, group) => (
        <div key={group} aria-hidden="true" className={columns}>
          <span className={cn(blank, picture)} />
          <span>
            <span className={cn(bar, "my-0.5 h-6 w-72 max-w-full")} />
            <span className={cn(bar, "mt-2 mb-4 h-4 w-96 max-w-full")} />
            <span className="border-border-default flex h-19 items-center border-t">
              <span className={cn(bar, "h-5 w-full")} />
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
