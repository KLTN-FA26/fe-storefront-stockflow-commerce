"use client";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { notMergeableText } from "@/lib/domain/quote-merge-ask";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { dealTargetId, SEPARATE_DESTINATION } from "../quote-options-rules";

import type { ReactNode } from "react";
import type { QuoteDeal } from "../quote-options-dto";
import type { QuotePreparation } from "./use-quote-preparation";

/** What merging into `deal` does beyond adding the lines (§4.2): a sent quote comes back to us. */
function mergeEffectOf(deal: QuoteDeal): string | null {
  if (deal.kind === "SUPPLEMENT") return M.supplementOf(deal.orderNumber);
  if (deal.status === "SENT") return M.sentGoesBack(deal.quoteNumber);
  return null;
}

/** One way to choose: the button level with the first line of its words. */
export function RadioChoice({
  id,
  value,
  disabled = false,
  children,
}: {
  id: string;
  value: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <RadioGroupItem id={id} value={value} disabled={disabled} className="mt-0.5" />
      <Label htmlFor={id} className="grid min-w-0 flex-1 gap-0.5 leading-normal">
        {children}
      </Label>
    </div>
  );
}

const SMALL = "text-ink-secondary font-normal text-pretty";

/**
 * "Gửi yêu cầu vào" (flow audit §4.2, §4.3): the address's own request ("Báo giá riêng"), or a live quote of the same
 * project and address that `quote-options` says takes a merge. A deal that does not is listed, disabled, with why.
 * Shown only when quote-options names a live deal.
 */
export function QuoteDestinationField({
  state,
  disabled,
}: {
  state: QuotePreparation;
  disabled: boolean;
}) {
  if (state.deals.length === 0) return null;
  return (
    <fieldset>
      <legend className="text-support mb-1 font-semibold">{M.destination}</legend>
      <RadioGroup
        aria-label={M.destination}
        value={state.destination}
        onValueChange={state.chooseDestination}
        disabled={disabled}
        className="gap-0"
      >
        <RadioChoice id="quote-destination-separate" value={SEPARATE_DESTINATION}>
          {M.separate}
        </RadioChoice>
        {state.deals.map((deal) => {
          const target = dealTargetId(deal);
          const effect = deal.mergeable ? mergeEffectOf(deal) : null;
          return (
            <RadioChoice
              key={target}
              id={"quote-destination-" + target}
              value={target}
              disabled={!deal.mergeable}
            >
              <span>
                {deal.kind === "SUPPLEMENT"
                  ? M.mergeSupplement(deal.orderNumber, deal.supplementNumber)
                  : M.mergeInto(deal.quoteNumber)}
              </span>
              {deal.deliveryAddressLabel ? (
                <span className={SMALL}>{deal.deliveryAddressLabel}</span>
              ) : null}
              {deal.mergeable ? null : (
                <span className={SMALL}>{notMergeableText(deal.notMergeableReason)}</span>
              )}
              {effect && state.destination === target ? (
                <span role="note" className="text-warning-ink font-normal">
                  {effect}
                </span>
              ) : null}
              {deal.pendingMergeAsk && deal.mergeable ? (
                <span className={SMALL}>{M.pendingAskHere}</span>
              ) : null}
            </RadioChoice>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}
