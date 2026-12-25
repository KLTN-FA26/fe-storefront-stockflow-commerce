import { STORE_ROUTES } from "@/constants";
import { formatMoney } from "@/lib/format/money";
import type { Installment } from "@/lib/installments";

/** Money that came for an installment and is still looked into, for its transfer slip: the sum it asks for has not taken it off. */
export function receivedOf({
  receivedUnderReview,
  currency,
  orderId,
}: Pick<Installment, "receivedUnderReview" | "currency" | "orderId">) {
  return receivedUnderReview
    ? {
        amount: formatMoney(receivedUnderReview, currency),
        askHref: STORE_ROUTES.chat.about("ORDER", orderId),
      }
    : undefined;
}
