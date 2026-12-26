import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";

import { ANSWERED, answeringQuote } from "./quote-request-status";

import type { ProjectQuoteRequest } from "../types";

/** Where the quotes of a project stand, by their ids; the page reads it (another feature's). */
export type QuoteStates = ReadonlyMap<
  string,
  { label: string; waits: boolean; until: string | null }
>;

/**
 * Where one approved design is with its quotes. It is told of each design by itself: those of a project are quoted
 * together or apart, and again once a quote was signed, declined or ran out.
 */
export type DesignQuote =
  /** To be asked for now; `before`: it had a quote that is over. */
  | { kind: "free"; before: boolean }
  /** With us: asked, or waiting to join a quote at work. */
  | { kind: "asked" | "merging"; request: ProjectQuoteRequest }
  /** Being priced or written; `request`: the one it is written for, null when we began it ourselves. */
  | { kind: "drafting"; request: ProjectQuoteRequest | null }
  | { kind: "quoted"; quote: { id: string; number: string } };

type Place = NonNullable<ProjectQuoteRequest["lines"][number]["alreadyOn"]>[number];

/** Not the customer's to see yet: a price being worked out, or a quote never sent, which the BE gives no number. */
const isDraft = ({ where, number }: Place) => where === "PRICING" || (where === "QUOTE" && !number);

/** The quote itself while it is in play, or the order made of it that nobody signed yet. A signed one is over. */
const isOf =
  (quoteId: string) =>
  ({ where, quoteId: own, baseQuoteId }: Place) =>
    (where === "QUOTE" && own === quoteId) ||
    (where === "SUPPLEMENT" && (baseQuoteId === quoteId || own === quoteId));

/** The deal a design is on that none of the customer's requests is answered by: Sales drew it up on their own. */
function unaskedOf(places: readonly Place[]): DesignQuote | null {
  const sent = places.find(({ where, number }) => where === "QUOTE" && number);
  if (sent?.quoteId)
    return { kind: "quoted", quote: { id: sent.quoteId, number: sent.number ?? "" } };
  // The number of an order's place is the order's, not that of the quote it came of.
  const order = places.find(({ where }) => where === "SUPPLEMENT");
  if (order?.baseQuoteId) return { kind: "quoted", quote: { id: order.baseQuoteId, number: "" } };
  return places.some(isDraft) ? { kind: "drafting", request: null } : null;
}

/** `requests`: the project's, the newest first. A design is "free" only where the ask itself would take it. */
export function designQuoteOf(
  designId: string,
  requests: readonly ProjectQuoteRequest[],
): DesignQuote {
  const named = requests.flatMap((request) => {
    const line = request.lines.find((one) => one.designId === designId);
    return line ? [{ request, places: line.alreadyOn }] : [];
  });
  const open = named.find(({ request }) => request.status === "OPEN")?.request;
  if (open) return { kind: isPendingMergeAsk(open) ? "merging" : "asked", request: open };
  const answered = named.filter(({ request }) => ANSWERED.has(request.closedOutcome ?? ""));
  // Every line of a design names all the deals it is on, so it is looked for by what answered each request. A line that
  // names none at all is read from an older BE, and taken to be in play.
  for (const { request, places } of answered) {
    const quote = answeringQuote(request);
    if (quote ? (places?.some(isOf(quote.id)) ?? true) : (places?.some(isDraft) ?? true))
      return quote ? { kind: "quoted", quote } : { kind: "drafting", request };
  }
  return (
    unaskedOf(named.find(({ places }) => places)?.places ?? []) ?? {
      kind: "free",
      before: answered.length > 0,
    }
  );
}

/** Whether any of the project's designs is on a quote: how that one stands is then to be read. */
export const anyQuoted = (requests: readonly ProjectQuoteRequest[]) =>
  requests.some(({ lines }) =>
    lines.some(({ designId }) => designQuoteOf(designId, requests).kind === "quoted"),
  );
