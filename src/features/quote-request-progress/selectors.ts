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

/** The step's label as the customer reads it: who acts now, never a staff name or an internal role. */
export function stepLabel(step: QuoteRequestProgressStep): string {
  const state = STATE[step.state];
  const byState = (labels: { todo: string; current: string; done: string }) =>
    state === "current" ? labels.current : state === "todo" ? labels.todo : labels.done;
  switch (step.key) {
    case "SALES_REVIEW":
      return state === "current" && waitsOnCustomer(step)
        ? T.steps.salesReviewCustomer
        : byState(T.steps.SALES_REVIEW);
    case "TECHNICAL_REVIEW":
      return byState(T.steps.TECHNICAL_REVIEW);
    case "PREPARING_QUOTE":
      if (state === "current" && step.phase === "PRICING") return T.steps.pricing;
      if (state === "current" && step.phase === "DRAFTING") return T.steps.drafting;
      return byState(T.steps.PREPARING_QUOTE);
    case "SENT":
      return byState(T.steps.SENT);
    case "CUSTOMER_ANSWER":
      if (step.outcome === "ACCEPTED") return T.steps.accepted;
      if (step.outcome === "CHANGES_REQUESTED") return T.steps.changesRequested;
      return byState(T.steps.CUSTOMER_ANSWER);
    default:
      return T.steps.unknown;
  }
}

/**
 * Under a current step: "2/3" designs past it when the BE counts them (the design steps, the pricing
 * of the quote), then since when it is held. Nothing under a step that is not current.
 */
export function stepDetail(step: QuoteRequestProgressStep): string | null {
  if (step.state !== "CURRENT") return null;
  const parts: string[] = [];
  if (step.done != null && step.total != null && step.total > 1) {
    parts.push(`${formatNumber(step.done)}/${formatNumber(step.total)}`);
  }
  if (step.since) parts.push(T.since(formatDateTime(step.since)));
  return parts.length ? parts.join(" · ") : null;
}

/** The BE's steps as the shared stepper draws them; the customer's turn is the quote sent to them. */
export function progressItems(progress: QuoteRequestProgress): ProgressStepsItem[] {
  return progress.steps.map((step, index) => ({
    key: `${step.key}-${index}`,
    label: stepLabel(step),
    state: STATE[step.state],
    detail: stepDetail(step),
    alert: step.overdue,
    emphasis:
      step.state === "CURRENT" &&
      (step.key === "SENT" || (step.key === "SALES_REVIEW" && waitsOnCustomer(step))),
  }));
}

/**
 * The quote to open from the progress, while the request is still open (a merge into a live quote):
 * a closed request already links its answering quote beside its status.
 */
export function openQuoteOf(progress: QuoteRequestProgress): { id: string; number: string } | null {
  if (progress.requestStatus !== "OPEN" || !progress.quoteId) return null;
  return { id: progress.quoteId, number: progress.quoteNumber?.trim() ?? "" };
}
