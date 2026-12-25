import { Suspense } from "react";

import { QuotesScreen } from "@/features/quote/components/quotes-screen";
import { QuoteListSkeleton } from "@/features/quote/components/quote-states";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";

export default function QuotesPage() {
  return (
    <OrderListFrame title="Báo giá">
      {/* nuqs reads search params: Suspense keeps the rest of the route static. */}
      <Suspense fallback={<QuoteListSkeleton />}>
        <QuotesScreen />
      </Suspense>
    </OrderListFrame>
  );
}
