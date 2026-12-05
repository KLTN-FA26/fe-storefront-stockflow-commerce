import { SHIPPING_FEE_DETAIL_TEXT } from "@/constants/quote-fees";

import { formatMoney } from "@/lib/format/money";

import { ShippingFeeDetail } from "@/components/storefront/shipping-fee-detail";

import type { Quote } from "../types";

/**
 * The quote page's "Chi tiết phí vận chuyển" (pricing plan 2026-12-03 §2): how the shipping fee of the
 * offer as sent was computed. Nothing when the quote carries no detail (none priced, legacy, older BE).
 */
export function QuoteShippingFeeCard({
  quote,
  className,
}: {
  quote: Pick<Quote, "shippingFeeDetail">;
  /** The page's card class (QUOTE_CARD), passed in so this file does not import the lines card's. */
  className: string;
}) {
  if (!quote.shippingFeeDetail) return null;
  return (
    <section className={className} aria-label={SHIPPING_FEE_DETAIL_TEXT.title}>
      <ShippingFeeDetail
        collapsible
        detail={quote.shippingFeeDetail}
        money={(amount) => formatMoney(amount)}
        headingLevel="h2"
      />
    </section>
  );
}
