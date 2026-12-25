import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";

export default function OrdersLoading() {
  return (
    <OrderListFrame title="Đơn hàng">
      <DealRowsSkeleton label="Đang tải danh sách đơn hàng" />
    </OrderListFrame>
  );
}
