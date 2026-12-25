import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";

import { displayGroup, type OrderDisplayGroup } from "../lifecycle";

import type { Order } from "../types";

/** The order has come to its end, one way or another: its goods arrived, or they never will. */
const OVER: ReadonlySet<OrderDisplayGroup> = new Set<OrderDisplayGroup>([
  "DELIVERED",
  "COMPLETED",
  "CLOSED",
  "CANCELLED",
  "RETURNED",
  "PARTIALLY_RETURNED",
]);

const beside = cta({ size: "screen", look: "outline" });

/**
 * What one may do with an order whatever it asks for: once it is over, order the same again; while it takes one, ask for
 * a return (`returnHref`: `sales-rmas:CREATE` and a delivered shipment the BE still takes units of, kltn-docs 17 §4.10,
 * WF-05 TH-1); write about it at any time. "Đặt lại" (kltn-docs 14 §4.1 step 6, HOP-DONG-API-B §B6) opens the page that
 * fills a new quote request per design project from this order. The BE takes any order for it (ReorderDrafts); while one
 * is under way it would only be noise beside the next step (SF-UX-35).
 */
export function OrderHeaderActions({
  order,
  returnHref,
  leads = false,
  writes = true,
}: {
  order: Pick<Order, "orderId" | "orderNumber" | "status" | "statusGroup">;
  returnHref: string | null;
  /** The order asks for nothing more: what one does with goods that came is then the first thing to do. */
  leads?: boolean;
  /** Writing about the order is among them. */
  writes?: boolean;
}) {
  return (
    <>
      {OVER.has(displayGroup(order)) ? (
        <Link
          href={STORE_ROUTES.account.orders.reorder(order.orderId)}
          aria-label={`Đặt lại đơn ${order.orderNumber}`}
          className={leads ? cta({ size: "screen" }) : beside}
        >
          Đặt lại
        </Link>
      ) : null}
      {returnHref ? (
        <Link
          href={returnHref}
          aria-label={`Yêu cầu trả hàng cho đơn ${order.orderNumber}`}
          className={beside}
        >
          Yêu cầu trả hàng
        </Link>
      ) : null}
      {writes ? (
        <Link
          href={STORE_ROUTES.chat.about("ORDER", order.orderId)}
          aria-label={`Nhắn về đơn ${order.orderNumber}`}
          className={beside}
        >
          Nhắn về đơn này
        </Link>
      ) : null}
    </>
  );
}
