import { Truck } from "@/components/storefront/truck";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import css from "./delivery-road.module.css";

import type { ReactNode } from "react";

/**
 * A delivery as one sees it from the kerb: which one and when, in large words where it stands, and the company's truck with
 * the plate to look out for. One a sheet, for the delivery that is on now or the next one planned.
 */
export function DeliveryRoad({
  heading,
  state,
  plate,
  children,
}: {
  heading: ReactNode;
  state: ReactNode;
  plate?: string | null | undefined;
  children?: ReactNode;
}) {
  return (
    <div
      {...onTone("ochre")}
      className={cn(css.road, "bg-bg-surface text-ink-primary rounded-[var(--r-sm)]")}
    >
      <div
        className={cn(
          css.words,
          "flex flex-col items-start gap-y-2 p-6 @2xl:py-7 @2xl:pr-4 @2xl:pl-8",
        )}
      >
        {heading}
        <p className="heading-page text-chapter text-balance">{state}</p>
        {children}
        {plate ? (
          <p className="bg-stock-white text-stock-ink border-stock-ink text-sub mt-auto rounded-[var(--r-sm)] border-2 px-3 font-semibold tracking-wide tabular-nums">
            <span className="sr-only">Biển số xe </span>
            {plate}
          </p>
        ) : null}
      </div>
      <Truck sizes="(min-width: 64rem) 34rem, 24rem" className={css.truck} />
    </div>
  );
}
