import { z } from "zod";

import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

// BE OrderController takes `@PathVariable UUID orderId`; anything else answers
// 400 UNSUPPORTED_PARAMETER, so an id from the URL is checked before it is sent.
export const orderIdSchema = beId();

export const isValidOrderId = (orderId: string) => orderIdSchema.safeParse(orderId).success;

// Mirrors BE order.api.OrderStatus (main, after the 4B rescope). Lifecycle rules for these live in
// lifecycle.ts. IN_FULFILMENT is kept for the timeline of an order read before the rescope.
export const ORDER_STATUSES = [
  "DRAFT",
  "PENDING_CONTRACT",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "AWAITING_STOCK",
  "IN_PRODUCTION",
  "READY_TO_FULFILL",
  "PICKING",
  "PARTIALLY_FULFILLED",
  "PACKED",
  "IN_FULFILMENT",
  "ON_HOLD",
  "SHIPPED",
  "DELIVERY_FAILED",
  "DELIVERED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "COMPLETED",
  "CANCELLED",
  "CLOSED",
] as const;

export type KnownOrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * A status the FE does not know yet. The BE keeps adding some (CONFIRMED, IN_PRODUCTION and
 * READY_TO_FULFILL arrived after the first FE cut); one such order must not fail the whole
 * /orders/me page as a contract error, so it is shown as "Đang xử lý" and never offered for
 * cancellation.
 */
export const ORDER_STATUS_UNKNOWN = "UNKNOWN";

export const isKnownOrderStatus = (status: string): status is KnownOrderStatus =>
  (ORDER_STATUSES as readonly string[]).includes(status);

// Still a contract error when `status` is missing or not a string.
export const orderStatusSchema = z
  .string()
  .transform((status): KnownOrderStatus | typeof ORDER_STATUS_UNKNOWN =>
    isKnownOrderStatus(status) ? status : ORDER_STATUS_UNKNOWN,
  );

/**
 * What the customer reads (BE CustomerOrders.StatusGroup): one wording per group, whatever the
 * order's own status is. Tolerant like the status: a group newer than this FE becomes UNKNOWN.
 */
export const ORDER_STATUS_GROUPS = [
  "AWAITING_CONTRACT",
  "CONTRACT_UPDATING",
  "AWAITING_PAYMENT",
  "UNDER_REVIEW",
  "CONFIRMED",
  "AWAITING_STOCK",
  "IN_PRODUCTION",
  "PREPARING",
  "SHIPPING",
  "DELIVERED",
  // A return of the delivered goods is being decided; the goods are still the customer's (BE #380).
  "RETURN_REQUESTED",
  "CANCELLED",
  "RETURNED",
  // WF-05 F-2 (BE-35): the customer kept the goods of at least one delivered shipment, and the rest
  // came back - returned by them or brought back by the carrier. RETURNED stays for an order that
  // kept nothing.
  "PARTIALLY_RETURNED",
] as const;

export type KnownOrderStatusGroup = (typeof ORDER_STATUS_GROUPS)[number];

export const ORDER_STATUS_GROUP_UNKNOWN = "UNKNOWN";

export const orderStatusGroupSchema = z
  .string()
  .transform((group): KnownOrderStatusGroup | typeof ORDER_STATUS_GROUP_UNKNOWN =>
    (ORDER_STATUS_GROUPS as readonly string[]).includes(group)
      ? (group as KnownOrderStatusGroup)
      : ORDER_STATUS_GROUP_UNKNOWN,
  );

/** BE CustomerOrders.DeliveryState; only what staff recorded. Free-form on purpose: display only. */
export const DELIVERY_STATES = [
  "NOT_SHIPPED",
  "IN_TRANSIT",
  "PARTIALLY_DELIVERED",
  "DELIVERY_FAILED",
  "DELIVERED",
  "RETURNED",
  // WF-05 F-2: as the group of the same name - part delivered and kept, the rest came back.
  "PARTIALLY_RETURNED",
] as const;

export type KnownDeliveryState = (typeof DELIVERY_STATES)[number];

export const DELIVERY_STATE_UNKNOWN = "UNKNOWN";

export const deliveryStateSchema = z
  .string()
  .transform((state): KnownDeliveryState | typeof DELIVERY_STATE_UNKNOWN =>
    (DELIVERY_STATES as readonly string[]).includes(state)
      ? (state as KnownDeliveryState)
      : DELIVERY_STATE_UNKNOWN,
  );

/** BE shipment deliveryMode: PARCEL (giao lẻ) or FULL_TRUCKLOAD (xe nguyên chuyến). */
export const DELIVERY_MODES = ["PARCEL", "FULL_TRUCKLOAD"] as const;

export const deliveryModeSchema = tolerantEnum(DELIVERY_MODES);
