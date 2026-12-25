"use client";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { QuoteLoadError } from "@/features/quote/components/quote-states";

export default function QuotesError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <OrderListFrame title="Báo giá">
      <QuoteLoadError
        title="Chưa mở được danh sách báo giá"
        error={error}
        onRetry={retry}
        retrying={false}
      />
    </OrderListFrame>
  );
}
