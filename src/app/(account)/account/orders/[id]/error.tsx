"use client";

import { OrderDetailError } from "@/features/order/components/order-states";

export default function OrderPageError({ error, retry }: { error: Error; retry: () => void }) {
  return <OrderDetailError error={error} onRetry={retry} retrying={false} />;
}
