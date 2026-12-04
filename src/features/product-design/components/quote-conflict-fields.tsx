"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";

import { formatNumber } from "@/lib/format";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import {
  ALREADY_QUOTED_AS_ASKED,
  mergeableDealOf,
  quotedAsAskedLink,
} from "../quote-options-rules";
import { whenAlreadyAskedSchema } from "../quote-options-schemas";

import type { QuoteConflict } from "../quote-options-schemas";
import type { QuotePreparation } from "./use-quote-preparation";

/**
 * "Đổi số thùng / Cộng thêm" for each design already asked. `shown`: the conflicts of what is typed
 * now (`state.foresee`, asked as soon as a design is picked, UX round 3 K5); else those the last send
 * found.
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
        const allowed = conflict.choices;
        const label =
          conflict.where === "REQUEST"
            ? L.request
            : conflict.where === "SUPPLEMENT"
              ? L.supplement
              : L.quote;
        return (
          <fieldset
            key={conflict.designId + "-" + index}
            className="border-border-default grid gap-2 rounded-[var(--r-md)] border p-3"
          >
            <legend className="text-ink-primary px-1 text-sm font-semibold">
              {conflict.designName ?? L.choose}
            </legend>
            <p className="text-ink-secondary text-sm">
              {label}
              {conflict.quoteNumber ? " · " + conflict.quoteNumber : ""} · {L.currentCartons}:{" "}
              {formatNumber(conflict.cartonsNow)}
            </p>
            {conflict.reason === "USE_MERGE" ? (
              <p className="text-ink-secondary text-sm">
                {mergeableDealOf(state.deals, conflict.quoteId ?? conflict.baseQuoteId)
                  ? M.mergeThere(conflict.quoteNumber)
                  : M.mergeThereUnavailable}
              </p>
            ) : conflict.reason === "MERGE" ? (
              <p className="text-ink-secondary text-sm">{M.onTarget}</p>
            ) : conflict.reason === ALREADY_QUOTED_AS_ASKED ? (
              <QuotedAsAsked conflict={conflict} />
            ) : conflict.reason === "SAME_ADDRESS_HAS_ONE_REQUEST" ? (
              <p className="text-ink-secondary text-sm">{L.sameAddress}</p>
            ) : null}
            <RadioGroup
              aria-label={L.choose}
              value={state.selected(conflict.designId, shown) ?? ""}
              onValueChange={(value) => {
                const choice = whenAlreadyAskedSchema.safeParse(value);
                if (choice.success) state.choose(conflict.designId, choice.data, shown);
              }}
              disabled={disabled}
            >
              {allowed.map((choice) => {
                const id = "quote-choice-" + conflict.designId + "-" + index + "-" + choice;
                return (
                  <div key={choice} className="flex min-h-11 items-center gap-2">
                    <RadioGroupItem id={id} value={choice} />
                    <Label htmlFor={id} className="flex min-h-11 flex-1 items-center">
                      {choice === "SEPARATE"
                        ? L.separate
                        : (choice === "REPLACE" ? L.replace : L.add) +
                          " " +
                          formatNumber(conflict.cartonsAsked) +
                          " " +
                          L.cartons}
                    </Label>
                  </div>
                );
              })}
            </RadioGroup>
          </fieldset>
        );
      })}
    </>
  );
}

/** "Thiết kế này đã có trong báo giá QT-… với đúng số thùng", with a link to that quote when it was sent. */
function QuotedAsAsked({ conflict }: { conflict: QuoteConflict }) {
  const quoteId = quotedAsAskedLink(conflict);
  return (
    <div className="space-y-1">
      <p className="text-ink-secondary text-sm">
        {L.alreadyQuotedAsAsked(conflict.where, conflict.quoteNumber)}
      </p>
      {quoteId ? (
        <Link
          href={STORE_ROUTES.account.quotes.detail(quoteId)}
          className="text-accent inline-flex min-h-11 items-center text-sm font-medium"
        >
          {L.viewQuote}
          {conflict.quoteNumber ? ` ${conflict.quoteNumber}` : ""}
        </Link>
      ) : null}
    </div>
  );
}
