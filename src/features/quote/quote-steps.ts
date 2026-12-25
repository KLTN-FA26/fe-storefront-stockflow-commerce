import { orderSteps, quoteSteps, type DealStepId, type DealSteps } from "@/lib/domain/deal-steps";
import { formatDate } from "@/lib/format/date";

import { isSupplement } from "./supplement";

import type { Quote, QuoteStatus } from "./types";

/** A quote an order can still come of. */
const OPEN: readonly QuoteStatus[] = ["DRAFT", "SENT", "CHANGES_REQUESTED", "UNKNOWN"];
/** Accepted: the order and its contract are being drawn up, and the customer does not see them yet. */
const TAKEN: readonly QuoteStatus[] = ["ACCEPTED", "CONVERTED"];

/** How far a quote has come on the way of a deal; null when that way ends here, or was begun by another quote. */
export function stepsOfQuote(status: QuoteStatus): DealSteps | null {
  if (OPEN.includes(status)) return quoteSteps(true);
  if (TAKEN.includes(status)) return orderSteps({ group: "CONTRACT_UPDATING" });
  return null;
}

/** The papers a quote will bring with it, each with when it is written: the pocket of a quote no order can be seen of yet. */
export function quoteSheets(
  quote: Pick<Quote, "quoteNumber" | "requestedDeliveryDate" | "supplement">,
  status: QuoteStatus,
) {
  const steps = isSupplement(quote) ? null : stepsOfQuote(status);
  if (!steps) return null;
  const facts: Record<DealStepId, string> = {
    quote: quote.quoteNumber,
    contract: steps.contract === "now" ? "Chúng tôi đang lập" : "Sau khi chấp nhận",
    payments: "Theo hợp đồng",
    production: "Sau khi ký hợp đồng",
    shipping: quote.requestedDeliveryDate
      ? `Yêu cầu giao ${formatDate(quote.requestedDeliveryDate)}`
      : "Sau khi in xong",
    invoices: "Sau mỗi đợt giao",
  };
  return (Object.keys(facts) as DealStepId[]).map((id) => ({
    id,
    state: steps[id],
    fact: facts[id],
  }));
}
