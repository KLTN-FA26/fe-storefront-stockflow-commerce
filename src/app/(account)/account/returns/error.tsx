"use client";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { ReturnLoadError } from "@/features/returns";

export default function ReturnsError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <OrderListFrame title="Trả hàng">
      <ReturnLoadError
        title="Chưa mở được yêu cầu trả hàng"
        error={error}
        onRetry={retry}
        retrying={false}
      />
    </OrderListFrame>
  );
}
