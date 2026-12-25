"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { RadioGroup } from "@/components/ui/radio-group";
import { formatNumber } from "@/lib/format";

import {
  ALREADY_QUOTED_AS_ASKED,
  mergeableDealOf,
  quotedAsAskedLink,
} from "../quote-options-rules";
import { whenAlreadyAskedSchema } from "../quote-options-schemas";
import { RadioChoice } from "./quote-destination-field";

import type { QuoteConflict, WhenAlreadyAsked } from "../quote-options-schemas";
import type { QuotePreparation } from "./use-quote-preparation";

/** Where the design is asked for already, and with how many cartons. */
function whereNow({ where, quoteNumber, cartonsNow }: QuoteConflict): string {
  const place = where === "REQUEST" ? L.request : where === "SUPPLEMENT" ? L.supplement : L.quote;
  return `Đang có ${formatNumber(cartonsNow)} thùng trong ${place}${quoteNumber ? ` ${quoteNumber}` : ""}.`;
}

function choiceName(choice: WhenAlreadyAsked, cartonsAsked: number): string {
  if (choice === "SEPARATE") return L.separate;
  return `${choice === "REPLACE" ? L.replace : L.add} ${formatNumber(cartonsAsked)} ${L.cartons}`;
}

/**
 * "Đổi số thùng / Cộng thêm" for each design already asked. `shown`: the conflicts of what is typed now
 * (`state.foresee`, asked as soon as a design is picked, UX round 3 K5); else those the last send found.
 */
export function QuoteConflictFields({
  state,
  disabled,
  shown,
}: {
  state: QuotePreparation;
  disabled: boolean;
  shown?: readonly QuoteConflict[] | undefined;
}) {
  const rows = shown ? state.rowsOf(shown) : state.conflicts;
  return (
    <>
      {rows.map((conflict, index) => {
        const { designId, reason } = conflict;
        const why =
          reason === "USE_MERGE"
            ? mergeableDealOf(state.deals, conflict.quoteId ?? conflict.baseQuoteId)
              ? M.mergeThere(conflict.quoteNumber)
              : M.mergeThereUnavailable
            : reason === "MERGE"
              ? M.onTarget
              : reason === "SAME_ADDRESS_HAS_ONE_REQUEST"
                ? L.sameAddress
                : null;
        return (
          <fieldset key={designId + "-" + index} className="border-border-default border-t pt-4">
            <legend className="sr-only">{conflict.designName ?? L.choose}</legend>
            <p aria-hidden="true" className="text-support font-semibold">
              {conflict.designName ?? L.choose}
            </p>
            {reason === ALREADY_QUOTED_AS_ASKED ? (
              <QuotedAsAsked conflict={conflict} />
            ) : (
              <p className="text-note text-ink-secondary text-pretty">
                {whereNow(conflict)}
                {why ? ` ${why}` : ""}
              </p>
            )}
            <RadioGroup
              aria-label={L.choose}
              value={state.selected(designId, shown) ?? ""}
              onValueChange={(value) => {
                const choice = whenAlreadyAskedSchema.safeParse(value);
                if (choice.success) state.choose(designId, choice.data, shown);
              }}
              disabled={disabled}
              className="mt-1 gap-0"
            >
              {conflict.choices.map((choice) => (
                <RadioChoice
                  key={choice}
                  id={"quote-choice-" + designId + "-" + index + "-" + choice}
                  value={choice}
                >
                  {choiceName(choice, conflict.cartonsAsked)}
                </RadioChoice>
              ))}
            </RadioGroup>
          </fieldset>
        );
      })}
    </>
  );
}

/** "Đã có trong báo giá QT-… với đúng số thùng này.", with a link to that quote when it was sent. */
function QuotedAsAsked({ conflict }: { conflict: QuoteConflict }) {
  const quoteId = quotedAsAskedLink(conflict);
  return (
    <>
      <p className="text-note text-ink-secondary text-pretty">
        {L.alreadyQuotedAsAsked(conflict.where, conflict.quoteNumber)}
      </p>
      {quoteId ? (
        <Link
          href={STORE_ROUTES.account.quotes.detail(quoteId)}
          className="text-note inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
          {L.viewQuote}
          {conflict.quoteNumber ? ` ${conflict.quoteNumber}` : ""}
        </Link>
      ) : null}
    </>
  );
}
