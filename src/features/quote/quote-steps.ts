import { quoteSteps, type DealStepId } from "@/lib/domain/deal-steps";
import { formatDate } from "@/lib/format/date";

import { isSupplement } from "./supplement";

import type { Quote, QuoteStatus } from "./types";

/**
 * The papers a quote will bring with it, each with when it is written: the pocket of a quote no order can be seen of yet.
 * Null where none will come of it, or where it adds to an order that has a pocket of its own.
 */
export function quoteSheets(
  quote: Pick<Quote, "quoteNumber" | "requestedDeliveryDate" | "supplement">,
  status: QuoteStatus,
) {
  const steps = quoteSteps(status);
  if (isSupplement(quote) || steps.quote === "off") return null;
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
