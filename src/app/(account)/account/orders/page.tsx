import { Suspense } from "react";

import { WaitingWork } from "@/features/customer/todo";
import { OrdersScreen } from "@/features/order/components/orders-screen";

import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";

/** Where a customer comes after signing in: what waits for them, then every order. */
export default function OrdersPage() {
  return (
    <OrderListFrame title="Đơn hàng" head={<WaitingWork />}>
      {/* nuqs reads search params: Suspense keeps the rest of the route static. */}
      <Suspense fallback={<DealRowsSkeleton label="Đang tải danh sách đơn hàng" />}>
        <OrdersScreen />
      </Suspense>
    </OrderListFrame>
  );
}
