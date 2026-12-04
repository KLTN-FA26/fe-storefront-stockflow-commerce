import { MAX_QUOTE_CARTONS } from "./quote-request-rules";

import type { QuoteDeal, QuoteOptions } from "./quote-options-dto";
import type { QuoteConflict, WhenAlreadyAsked } from "./quote-options-schemas";
import type { ProjectQuoteRequestInput } from "./types";

/** 409 conflict reason: the design is on a live deal with exactly the cartons asked; only SEPARATE. */
export const ALREADY_QUOTED_AS_ASKED = "ALREADY_QUOTED_AS_ASKED";

/**
 * Flow audit §3.2 / BE resolveAsked, for an add to the project's request of the address: a
 * same-address request wins, and asks only when the cartons differ - the same cartons again change
 * nothing (BE QuoteRequestRules.askedAgain); a design on a live deal offers SEPARATE only here
 * (USE_MERGE) - merging is the destination choice (`mergeConflictsFromOptions`) - except the very
 * cartons every live deal has already (audit round 2 Q12b): that line changes nothing and is left
 * out, and only when that leaves the ask with nothing at all (no line taken, none on the request) is
 * it asked, SEPARATE the one choice (ALREADY_QUOTED_AS_ASKED). An edit of the whole request asks
 * nothing: BE request() never reads `whenAlreadyAsked`.
 */
export function conflictsFromOptions(
  options: QuoteOptions,
  input: ProjectQuoteRequestInput,
): QuoteConflict[] {
  const seen = { taken: false };
  const quotedAsAsked: QuoteConflict[] = [];
  const conflicts = input.lines.flatMap((line, index): QuoteConflict[] => {
    const current = options.openRequest?.lines.find((row) => row.designId === line.designId);
    if (current?.cartons === line.cartons) {
      seen.taken = true;
      return [];
    }
    if (current)
      return [
        {
          index,
          designId: line.designId,
          designName: current.designName,
          where: "REQUEST",
          requestId: options.openRequest?.id,
          cartonsNow: current.cartons,
          cartonsAsked: line.cartons,
          choices:
            current.cartons + line.cartons <= MAX_QUOTE_CARTONS ? ["REPLACE", "ADD"] : ["REPLACE"],
          reason: "SAME_ADDRESS_HAS_ONE_REQUEST",
        },
      ];
    const live = (
      options.designs.find((design) => design.designId === line.designId)?.alreadyOn ?? []
    ).filter((on) => on.where === "QUOTE" || on.where === "SUPPLEMENT");
    if (live.length === 0) {
      seen.taken = true;
      return [];
    }
    const asAsked = live.every((on) => on.cartons === line.cartons);
    const rows = live.map((on): QuoteConflict => ({
      index,
      designId: line.designId,
      where: on.where,
      quoteId: on.quoteId,
      baseQuoteId: on.baseQuoteId,
      quoteNumber: on.number,
      cartonsNow: on.cartons,
      cartonsAsked: line.cartons,
      choices: ["SEPARATE"],
      reason: asAsked ? ALREADY_QUOTED_AS_ASKED : "USE_MERGE",
    }));
    if (!asAsked) return rows;
    quotedAsAsked.push(...rows);
    return [];
  });
  const nothingElse = !seen.taken && (options.openRequest?.lines.length ?? 0) === 0;
  return conflicts.length === 0 && nothingElse ? quotedAsAsked : conflicts;
}

/**
 * The quote an ALREADY_QUOTED_AS_ASKED conflict points the customer to: only one they were sent (the
 * BE names a number then), the supplement's own quote, else an unsigned order's base quote.
 */
export function quotedAsAskedLink(conflict: QuoteConflict): string | null {
  if (conflict.reason !== ALREADY_QUOTED_AS_ASKED || !conflict.quoteNumber) return null;
  return conflict.quoteId ?? conflict.baseQuoteId ?? null;
}

/**
 * The reason a conflict is shown with, the same whether this FE foresaw it or the BE refused with it.
 * BE sends `reason` null for a design asked again with no choice (resolveAsked: on the request, or on
 * a live deal; askMerge: on the target), where `conflictsFromOptions` / `mergeConflictsFromOptions`
 * name it; a null one takes the name foreseen for that case, so the hint under it does not flicker
 * when the 409 replaces the forecast. A reason the BE names is kept as it is.
 */
export function withForeseenReasons(
  conflicts: readonly QuoteConflict[],
  merging: boolean,
): QuoteConflict[] {
  return conflicts.map((conflict) =>
    conflict.reason
      ? conflict
      : {
          ...conflict,
          reason: merging
            ? "MERGE"
            : conflict.where === "REQUEST"
              ? "SAME_ADDRESS_HAS_ONE_REQUEST"
              : "USE_MERGE",
        },
  );
}

/** Presentation rows keep allowed-choice intersection and name lookups outside JSX. */
export function quoteConflictRows(conflicts: readonly QuoteConflict[], options?: QuoteOptions) {
  return conflicts.map((conflict) => ({
    ...conflict,
    designName:
      conflict.designName ??
      options?.designs.find((design) => design.designId === conflict.designId)?.name,
    choices: conflict.choices.filter((choice) =>
      conflicts
        .filter((other) => other.designId === conflict.designId)
        .every((other) => other.choices.includes(choice)),
    ),
  }));
}

export const conflictSignature = (conflicts: readonly QuoteConflict[], addressId: string) =>
  JSON.stringify([addressId, conflicts]);

/** "REQUEST": the project's request of the address; a quote id: a merge ask on that live quote. */
export const SEPARATE_DESTINATION = "REQUEST";

/** The two choices when a design is asked again: ADD only while the sum stays in range. */
const againChoices = (now: number, asked: number): WhenAlreadyAsked[] =>
  now + asked <= MAX_QUOTE_CARTONS ? ["REPLACE", "ADD"] : ["REPLACE"];

/**
 * Flow audit §4.3: merging into `deal`, a design already on that quote, or on the merge ask waiting
 * on it, needs the customer's REPLACE or ADD (BE askMerge); every other design simply joins.
 */
export function mergeConflictsFromOptions(
  options: QuoteOptions,
  input: ProjectQuoteRequestInput,
  deal: QuoteDeal,
): QuoteConflict[] {
  return input.lines.flatMap((line, index): QuoteConflict[] => {
    const where = options.designs.find((design) => design.designId === line.designId)?.alreadyOn;
    const there =
      where?.find(
        (on) =>
          on.where === "MERGE_ASK" &&
          (Boolean(on.requestId && on.requestId === deal.pendingMergeAsk) ||
            Boolean(
              on.quoteId && (on.quoteId === deal.quoteId || on.quoteId === deal.baseQuoteId),
            )),
      ) ??
      where?.find(
        (on) =>
          (on.where === "QUOTE" || on.where === "SUPPLEMENT") &&
          (Boolean(on.quoteId && on.quoteId === deal.quoteId) ||
            Boolean(on.baseQuoteId && on.baseQuoteId === deal.baseQuoteId)),
      );
    if (!there) return [];
    return [
      {
        index,
        designId: line.designId,
        where: there.where,
        requestId: there.requestId,
        quoteId: deal.quoteId,
        baseQuoteId: deal.baseQuoteId,
        quoteNumber: deal.supplementNumber ?? deal.quoteNumber,
        cartonsNow: there.cartons,
        cartonsAsked: line.cartons,
        choices: againChoices(there.cartons, line.cartons),
        reason: "MERGE",
      },
    ];
  });
}

/** Lines whose design is not approved now: a merge ask takes approved designs only (§4.1). */
export const unapprovedForMerge = (options: QuoteOptions, input: ProjectQuoteRequestInput) =>
  input.lines.filter(
    (line) => !options.designs.some((design) => design.designId === line.designId),
  );

/** The live deal a USE_MERGE conflict names, when the customer may merge into it. */
export const mergeableDealOf = (
  deals: readonly QuoteDeal[],
  quoteId: string | null | undefined,
): QuoteDeal | null =>
  (quoteId
    ? deals.find(
        (deal) => (deal.quoteId === quoteId || deal.baseQuoteId === quoteId) && deal.mergeable,
      )
    : null) ?? null;

/** BE Deal: a supplement without an open quote names its base as the merge target. */
export const dealTargetId = (deal: QuoteDeal) => deal.quoteId ?? deal.baseQuoteId ?? "";
