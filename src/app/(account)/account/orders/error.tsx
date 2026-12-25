"use client";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { OrderLoadError } from "@/features/order/components/order-states";

export default function OrdersError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <OrderListFrame title="Đơn hàng">
      <OrderLoadError
        title="Chưa mở được danh sách đơn hàng"
        error={error}
        onRetry={retry}
        retrying={false}
      />
    </OrderListFrame>
  );
}
