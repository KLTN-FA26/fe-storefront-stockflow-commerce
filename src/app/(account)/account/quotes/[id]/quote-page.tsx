"use client";

import { OrderPapers } from "@/features/order/components/order-papers";
import { QuoteDetailScreen } from "@/features/quote/components/quote-detail-screen";

/** A quote, with the papers of the order made from it where there is one. */
export function QuotePage({ quoteId }: { quoteId: string }) {
  return (
    <QuoteDetailScreen
      quoteId={quoteId}
      orderPapers={(orderId) => <OrderPapers orderId={orderId} />}
    />
  );
}
