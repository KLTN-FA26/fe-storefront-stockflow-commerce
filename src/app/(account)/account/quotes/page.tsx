import { Suspense } from "react";

import { QuoteListSkeleton } from "@/features/quote/components/quote-states";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";

import { QuotesAndRequests } from "./quotes-and-requests";

export default function QuotesPage() {
  return (
    <OrderListFrame title="Báo giá">
      {/* nuqs reads search params: Suspense keeps the rest of the route static. */}
      <Suspense fallback={<QuoteListSkeleton />}>
        <QuotesAndRequests />
      </Suspense>
    </OrderListFrame>
  );
}
