"use client";

import { Collapsible } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SHIPPING_FEE_DETAIL_TEXT as T } from "@/constants/quote-fees";

import { cn } from "@/lib/cn";
import {
  isShippingFeePriced,
  shippingFeeDetailFigures,
  type QuoteShippingFeeDetail,
} from "@/lib/domain/quote-shipping-fee";
import { formatNumber } from "@/lib/format/number";

import { ShippingFeeBatches } from "./shipping-fee-batches";

interface ShippingFeeDetailProps {
  detail: QuoteShippingFeeDetail;
  /** Formats an amount in the quote's currency. */
  money: (amount: number) => string;
  /** The heading's level: h2 as a card of the page, h3 inside a dialog or panel. */
  headingLevel?: "h2" | "h3";
  className?: string | undefined;
  collapsible?: boolean;
}

/**
 * "Chi tiết phí vận chuyển" (pricing plan 2026-12-03 §2, owner decision Q3): the shipping fee as the quote
 * charges it - the one binding figure, before VAT - then how it was computed: the distance (the band's internal
 * code is not shown, UX round 3 K10; a band Sales chose by hand is said in words), and per delivery batch its m³, fee parts, minimum and fee. Per-batch figures explain;
 * they may differ by rounding from the charged fee and from invoices, and the page says so. When the fee is
 * the lines' surcharges, each batch says what the customer pays for it and the rounding up per carton is
 * named (item 11). A fee that was not priced gets one sentence why, no numbers (INCOMPLETE: Sales are
 * completing a carton's size).
 */
export function ShippingFeeDetail({
  detail,
  money,
  headingLevel = "h3",
  className,
  collapsible = false,
}: ShippingFeeDetailProps) {
  const Heading = headingLevel;
  const heading = (
    <Heading className="font-display text-ink-primary text-sm font-semibold">{T.title}</Heading>
  );
  const figures = shippingFeeDetailFigures(detail);
  if (!isShippingFeePriced(detail.status)) {
    // INCOMPLETE (item 5): Sales are completing a carton's size; no figure is shown until they do.
    return (
      <div className={cn("space-y-1", className)}>
        {heading}
        <p className="text-ink-secondary text-sm">{T.notPriced[detail.status]}</p>
        {detail.status === "INCOMPLETE" && figures.unmeasuredSkus.length > 0 ? (
          <p className="text-ink-tertiary text-xs">
            {T.completing(figures.unmeasuredSkus.join(", "))}
          </p>
        ) : null}
      </div>
    );
  }
  return (
    <div className={cn("space-y-3", className)}>
      {heading}
      <div>
        <dl className="flex items-baseline justify-between gap-4 text-sm">
          <dt className="text-ink-primary font-semibold">{T.total}</dt>
          <dd className="font-display text-ink-primary text-base font-bold tabular-nums">
            {figures.total == null ? "—" : money(figures.total)}
          </dd>
        </dl>
        <p className="text-ink-tertiary text-xs">{T.totalHint}</p>
      </div>
      <Collapsible.Root defaultOpen={!collapsible}>
        {collapsible ? (
          <Collapsible.Trigger asChild>
            <Button variant="ghost" className="min-h-11 gap-2 px-0">
              Chi tiết <ChevronDown aria-hidden className="size-4" />
            </Button>
          </Collapsible.Trigger>
        ) : null}
        <Collapsible.Content className="space-y-3">
          <dl className="space-y-1.5 text-sm">
            {detail.km != null ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-secondary">{T.distance}</dt>
                <dd className="text-ink-primary tabular-nums">{T.km(formatNumber(detail.km))}</dd>
              </div>
            ) : null}
          </dl>
          {detail.bandChosenByHand ? (
            <p className="text-ink-secondary text-xs">{T.bandByHand}</p>
          ) : null}
          <ShippingFeeBatches batches={detail.batches} money={money} />
          {figures.roundingUp != null && detail.distanceFee != null ? (
            <div className="space-y-1 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-ink-secondary">{T.distanceFee}</span>
                <span className="text-ink-secondary tabular-nums">{money(detail.distanceFee)}</span>
              </div>
              <p className="text-ink-secondary">{T.roundingUp(money(figures.roundingUp))}</p>
            </div>
          ) : null}
          {figures.adjusted && detail.distanceFee != null ? (
            <div className="space-y-1 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-ink-secondary">{T.distanceFee}</span>
                <span className="text-ink-secondary tabular-nums">{money(detail.distanceFee)}</span>
              </div>
              <p className="text-ink-secondary">{T.adjusted}</p>
            </div>
          ) : null}
          {figures.unmeasuredSkus.length > 0 ? (
            <p className="text-warning-ink text-xs">
              {T.unmeasured(figures.unmeasuredSkus.join(", "))}
            </p>
          ) : null}
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  );
}
