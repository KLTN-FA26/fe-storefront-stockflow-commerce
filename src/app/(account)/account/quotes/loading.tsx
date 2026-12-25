import { QuoteListSkeleton } from "@/features/quote/components/quote-states";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";

export default function QuotesLoading() {
  return (
    <OrderListFrame title="Báo giá">
      <QuoteListSkeleton />
    </OrderListFrame>
  );
}
