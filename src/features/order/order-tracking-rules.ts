import type { OrderDisplayGroup } from "./lifecycle";
import type { Order } from "./types";

/** From the Shipped step on the goods are on vehicles (17 §4.9): before it there is nothing to track, so nothing is asked. */
export const TRACKED_GROUPS: ReadonlySet<OrderDisplayGroup> = new Set([
  "SHIPPING",
  "DELIVERED",
  "RETURN_REQUESTED",
  "COMPLETED",
  "RETURNED",
  "PARTIALLY_RETURNED",
  "CLOSED",
]);

/**
 * A delivery batch already handed over (17 BR-27, 09 §4.2 step 8): the BE reports the order as in transit even while
 * a multi-batch order is still "Đang chuẩn bị hàng", so the vehicle card shows then too. It hides itself when empty.
 */
export function hasGoodsOnTheRoad(order: Pick<Order, "deliveryState">): boolean {
  return Boolean(order.deliveryState) && order.deliveryState !== "NOT_SHIPPED";
}
