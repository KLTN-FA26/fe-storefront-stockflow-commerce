import { QUOTE_REQUEST_PROGRESS_TEXT as T } from "@/constants/quote-request-progress-text";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import type { ProgressStepsItem, ProgressStepsState } from "@/components/storefront/progress-steps";

import { HOLDER_CUSTOMER } from "./schemas";
import type { QuoteRequestProgress, QuoteRequestProgressStep } from "./types";

const STATE: Record<QuoteRequestProgressStep["state"], ProgressStepsState> = {
  DONE: "done",
  CURRENT: "current",
  TODO: "todo",
  SKIPPED: "skipped",
  UNKNOWN: "todo",
};

/** The step waits on the customer (BE holder CUSTOMER). */
function waitsOnCustomer(step: QuoteRequestProgressStep): boolean {
  const holder = step.holder?.role;
  return holder === HOLDER_CUSTOMER;
}

/**
 * The quote sent to the customer is past its validity: SENT is current and the BE flags it overdue,
 * which on SENT means exactly a quote EXPIRED (QuoteRequestProgress.of); the top-level quoteStatus
 * says the same when the quote is named. Nothing waits on the customer any more.
 */
function expiredQuote(step: QuoteRequestProgressStep, quoteStatus?: string | null): boolean {
  return (
    step.key === "SENT" && step.state === "CURRENT" && (step.overdue || quoteStatus === "EXPIRED")
  );
}

/** The step's label as the customer reads it: who acts now, never a staff name or an internal role. */
export function stepLabel(step: QuoteRequestProgressStep, quoteStatus?: string | null): string {
  const state = STATE[step.state];
  const byState = (labels: { todo: string; current: string; done: string }) =>
    state === "current" ? labels.current : state === "done" ? labels.done : labels.todo;
  switch (step.key) {
    case "SALES_REVIEW":
      return state === "current" && waitsOnCustomer(step)
        ? T.steps.salesReviewCustomer
        : byState(T.steps.SALES_REVIEW);
    case "TECHNICAL_REVIEW":
      return byState(T.steps.TECHNICAL_REVIEW);
    case "PREPARING_QUOTE":
      if (state === "current" && step.phase === "CONFIRMING") return T.steps.confirming;
      if (state === "current" && step.phase === "PRICING") return T.steps.pricing;
      if (state === "current" && step.phase === "DRAFTING") return T.steps.drafting;
      return byState(T.steps.PREPARING_QUOTE);
    case "SENT":
      return expiredQuote(step, quoteStatus) ? T.steps.expired : byState(T.steps.SENT);
    case "CUSTOMER_ANSWER":
      if (step.outcome === "ACCEPTED") return T.steps.accepted;
      if (step.outcome === "CHANGES_REQUESTED") return T.steps.changesRequested;
      return byState(T.steps.CUSTOMER_ANSWER);
    default:
      return T.steps.unknown;
  }
}

/**
 * Since when a step is held for this request: never before it was sent. The BE dates the one that confirms it by the
 * designs' approval, and only an approved design may be asked for, at times weeks later.
 */
const heldSince = (since: string, sentAt: string | undefined): string =>
  sentAt && Date.parse(sentAt) > Date.parse(since) ? sentAt : since;

/**
 * Under a current step: "2/3 bản" past it when the BE counts them (the design steps, the pricing
 * of the quote), then since when it is held. Under any other nothing, but that it was not needed.
 */
export function stepDetail(step: QuoteRequestProgressStep, sentAt?: string): string | null {
  if (step.state === "SKIPPED") return T.skipped;
  if (step.state !== "CURRENT") return null;
  const parts: string[] = [];
  // PREPARING_QUOTE counts the designs priced: shown while pricing, not once the quote is being written. Under a step
  // that waits for the customer, "1/2 bản" would read as the ones to mend, not the ones past it.
  const counted =
    !waitsOnCustomer(step) && (step.key !== "PREPARING_QUOTE" || step.phase === "PRICING");
  if (counted && step.done != null && step.total != null && step.total > 1) {
    parts.push(T.counted(formatNumber(step.done), formatNumber(step.total)));
  }
  if (step.since) parts.push(T.since(formatDateTime(heldSince(step.since, sentAt))));
  return parts.length ? parts.join(", ") : null;
}

/**
 * The BE's steps as the shared stepper draws them; the customer's turn is the quote sent to them. `sentAt`: when the
 * request was sent, which the progress itself does not say.
 */
export function progressItems(
  progress: QuoteRequestProgress,
  sentAt?: string,
): ProgressStepsItem[] {
  return progress.steps.map((step, index) => {
    // An expired quote says so in its label; no "your turn" and no overdue dot on top of it.
    const expired = expiredQuote(step, progress.quoteStatus);
    return {
      key: `${step.key}-${index}`,
      label: stepLabel(step, progress.quoteStatus),
      state: STATE[step.state],
      detail: stepDetail(step, sentAt),
      alert: step.overdue && !expired,
      emphasis:
        !expired &&
        step.state === "CURRENT" &&
        (step.key === "SENT" || (step.key === "SALES_REVIEW" && waitsOnCustomer(step))),
    };
  });
}

/** Whether the quote sent waits for the customer's answer, or has run out waiting; null at any other step. */
export function sentQuoteState({
  steps,
  quoteStatus,
}: Pick<QuoteRequestProgress, "steps" | "quoteStatus">): "waiting" | "expired" | null {
  const step = steps.find(({ key, state }) => key === "SENT" && state === "CURRENT");
  if (!step) return null;
  return expiredQuote(step, quoteStatus) ? "expired" : "waiting";
}

/**
 * The quote to open from the progress, while the request is still open (a merge into a live quote):
 * a closed request already links its answering quote beside its status.
 */
export function openQuoteOf(progress: QuoteRequestProgress): { id: string; number: string } | null {
  if (progress.requestStatus !== "OPEN" || !progress.quoteId) return null;
  return { id: progress.quoteId, number: progress.quoteNumber?.trim() ?? "" };
}
