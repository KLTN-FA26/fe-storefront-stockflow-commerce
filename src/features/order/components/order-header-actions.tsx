import Link from "next/link";
import { Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { Order } from "../types";
import { OrderReorder } from "./order-reorder";

/**
 * The actions beside the order's title: "Đặt lại", and under it "Yêu cầu trả hàng" when the order
 * takes a return now (`returnHref`, the same gate as the help card: `sales-rmas:CREATE` and a
 * delivered shipment the BE still takes units of — kltn-docs 17 §4.10, WF-05 TH-1). Stacked, both
 * buttons take the wider one's width.
 */
export function OrderHeaderActions({
  order,
  returnHref,
}: {
  order: Pick<Order, "orderId" | "orderNumber" | "status" | "statusGroup">;
  returnHref: string | null;
}) {
  return (
    <div className="flex flex-col items-stretch gap-2">
      <OrderReorder order={order} />
      {returnHref ? (
        <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
          <Link href={returnHref} aria-label={`Yêu cầu trả hàng cho đơn ${order.orderNumber}`}>
            <Undo2 aria-hidden className="mr-2 size-4" />
            Yêu cầu trả hàng
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
