"use client";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";

import { notMergeableText } from "@/lib/domain/quote-merge-ask";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { dealTargetId } from "../quote-options-rules";
import { SEPARATE_DESTINATION } from "../quote-options-rules";

import type { QuoteDeal } from "../quote-options-dto";
import type { QuotePreparation } from "./use-quote-preparation";

/** What merging into `deal` does beyond adding the lines (§4.2): a sent quote goes back to Sales. */
export function mergeEffectOf(deal: QuoteDeal): string | null {
  if (deal.kind === "SUPPLEMENT") return M.supplementOf(deal.orderNumber);
  if (deal.status === "SENT") return M.sentGoesBack(deal.quoteNumber);
  return null;
}

// Centred: a one-line option ("Báo giá riêng") left a blank band under its text with items-start.
const OPTION = "flex min-h-11 items-center gap-2 py-1";

/**
 * "Gửi yêu cầu vào" (flow audit §4.2, §4.3): the address's own request ("Báo giá riêng"), or a live
 * quote of the same project and address that `quote-options` says takes a merge. A deal that does
 * not is listed, disabled, with why. Shown only when quote-options names a live deal.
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
    <fieldset className="border-border-default grid gap-1 rounded-[var(--r-md)] border p-3">
      <legend className="text-ink-primary px-1 text-sm font-semibold">{M.destination}</legend>
      <RadioGroup
        aria-label={M.destination}
        value={state.destination}
        onValueChange={state.chooseDestination}
        disabled={disabled}
      >
        <div className={OPTION}>
          <RadioGroupItem id="quote-destination-separate" value={SEPARATE_DESTINATION} />
          <Label htmlFor="quote-destination-separate" className="grid flex-1 gap-0.5">
            <span>{M.separate}</span>
          </Label>
        </div>
        {state.deals.map((deal) => {
          const id = "quote-destination-" + dealTargetId(deal);
          const effect = deal.mergeable ? mergeEffectOf(deal) : null;
          return (
            <div key={dealTargetId(deal)} className={OPTION}>
              <RadioGroupItem id={id} value={dealTargetId(deal)} disabled={!deal.mergeable} />
              <Label htmlFor={id} className="grid flex-1 gap-0.5">
                <span>
                  {deal.kind === "SUPPLEMENT"
                    ? M.mergeSupplement(deal.orderNumber, deal.supplementNumber)
                    : M.mergeInto(deal.quoteNumber)}
                </span>
                {deal.deliveryAddressLabel ? (
                  <span className="text-ink-tertiary text-xs font-normal">
                    {deal.deliveryAddressLabel}
                  </span>
                ) : null}
                {deal.mergeable ? null : (
                  <span className="text-ink-secondary text-xs font-normal">
                    {notMergeableText(deal.notMergeableReason)}
                  </span>
                )}
                {effect && state.destination === dealTargetId(deal) ? (
                  <span role="note" className="text-warning-ink text-xs font-normal">
                    {effect}
                  </span>
                ) : null}
                {deal.pendingMergeAsk && deal.mergeable ? (
                  <span className="text-ink-tertiary text-xs font-normal">{M.pendingAskHere}</span>
                ) : null}
              </Label>
            </div>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}
