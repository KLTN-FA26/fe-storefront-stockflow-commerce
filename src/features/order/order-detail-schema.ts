import { z } from "zod";

import { FLOW_TEXT } from "@/constants/order-order-detail-schema-text";

import { pageResponseSchema } from "@/lib/api/page-response";
import {
  appliedOrderAmendmentSchema,
  openOrderSupplementSchema,
} from "@/lib/domain/order-amendment";
import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

import { customerDeliveryFailureDtoSchema } from "./delivery-failure-schemas";
import { orderFeeDtoSchema } from "./order-fee-schemas";
import {
  holdReasonSchema,
  CANCELLATION_REASON_CODES,
  currencySchema,
  instantSchema,
  orderAddressDtoSchema,
  orderCardDtoSchema,
  orderLineDtoSchema,
} from "./order-line-schemas";
import {
  orderShipmentDtoSchema,
  orderTimelineEntryDtoSchema,
  cancellationRequestDtoSchema,
  orderAllowedActionsDtoSchema,
} from "./order-shipment-schemas";
import {
  orderIdSchema,
  orderStatusSchema,
  orderStatusGroupSchema,
  deliveryStateSchema,
  deliveryModeSchema,
} from "./order-status-schemas";

/**
 * GET /orders/me/{orderId} (CustomerOrderDetailResponse). How the order is paid is not on it since
 * the BE moved payment to the contract's installments (4B-10): see `@/lib/installments`.
 */
export const orderDtoSchema = z.object({
  orderId: beId(),
  orderNumber: z.string().min(1),
  status: orderStatusSchema,
  statusGroup: orderStatusGroupSchema,
  // Set only while the order is ON_HOLD.
  holdReasonPublic: holdReasonSchema.nullish(),
  total: z.number().nonnegative(),
  // Goods and fees without VAT, and the VAT: the split of `total` (absent on an older BE).
  netAmount: z.number().nonnegative().nullish(),
  taxAmount: z.number().nonnegative().nullish(),
  currency: currencySchema,
  placedAt: instantSchema,
  // Absent when the customer never asked to cancel.
  cancellationRequest: cancellationRequestDtoSchema.nullish(),
  // Absent on an older BE.
  allowedActions: orderAllowedActionsDtoSchema.nullish(),
  shippingAddress: orderAddressDtoSchema.nullish(),
  // When the delivery address was last changed after the contract was signed, by an appendix
  // (HOP-DONG-API-2 §C3, QUYET-DINH C3); absent when it never was, and on an older BE.
  shippingAddressChangedAt: instantSchema.nullish(),
  lines: z.array(orderLineDtoSchema),
  // Plate fee, shipping fee, carton surcharges (BE CustomerOrderDetailResponse.fees); absent on an older BE.
  fees: z.array(orderFeeDtoSchema).default([]),
  // Oldest first.
  timeline: z.array(orderTimelineEntryDtoSchema).nullish(),
  deliveryState: deliveryStateSchema.nullish(),
  // The order-level mode the coordinator set (BE SCRUM-209); absent on an older BE.
  deliveryMode: deliveryModeSchema.nullish(),
  // Oldest first; empty until the first handover. Absent on an older BE.
  shipments: z.array(orderShipmentDtoSchema).nullish(),
  // D58 §3.6: one entry per lot the carrier brought back; empty when none. Absent on an older BE.
  deliveryFailures: z.array(customerDeliveryFailureDtoSchema).nullish(),
  // The quote the order was made from (flow audit 2026-12-03 §6): its supplements amend the order.
  // Absent on an order made before quotes, and on an older BE.
  amendments: z.array(appliedOrderAmendmentSchema).default([]),
  openSupplement: openOrderSupplementSchema.nullish(),
  sourceQuoteId: beId().nullish(),
  sourceQuoteNumber: z.string().nullish(),
});

export const orderPageDtoSchema = pageResponseSchema(orderCardDtoSchema);

// ── Input — POST /orders/{orderId}/cancellation (BE CancelOrderRequest, SCRUM-460) ──
// Body `{ reasonCode?, note? }`, both optional (defaults to CUSTOMER_REQUEST); `note` is at most
// 1000 characters and required for OTHER ("other with no explanation is not a reason"). The
// legacy `?reason=` free text is not used.
export const CANCELLATION_NOTE_MAX = 1000;

/**
 * Reasons a customer can honestly give. The rest of CancellationReasonCode (payment failed, out
 * of stock, suspected fraud, credit rejected, production issue) are decided by the system or by
 * staff, so they are not offered.
 */
export const CUSTOMER_CANCELLATION_REASONS = [
  "CUSTOMER_REQUEST",
  "DUPLICATE_ORDER",
  "OTHER",
] as const;

export const cancelOrderInputSchema = z
  .object({
    orderId: orderIdSchema,
    reasonCode: z.enum(CANCELLATION_REASON_CODES).optional(),
    note: z
      .string()
      .trim()
      .max(CANCELLATION_NOTE_MAX)
      .optional()
      .transform((note) => (note ? note : undefined)),
  })
  .refine((input) => input.reasonCode !== "OTHER" || input.note !== undefined, {
    path: ["note"],
    message: FLOW_TEXT.orderDetailSchemaText1,
  });

/** The dialog's form: the reasons a customer can give, and a note that OTHER cannot do without. */
export const cancellationFormSchema = z
  .object({
    reasonCode: z.enum(CUSTOMER_CANCELLATION_REASONS, { error: "Quý khách chọn lý do hủy." }),
    note: z.string().trim().max(CANCELLATION_NOTE_MAX, FLOW_TEXT.orderDetailSchemaText2),
  })
  .refine((form) => form.reasonCode !== "OTHER" || form.note.length > 0, {
    path: ["note"],
    message: FLOW_TEXT.orderDetailSchemaText3,
  });

/**
 * What a customer's cancellation did (BE CancellationResultResponse): CANCELLED at once (200), or
 * REQUESTED (202) for Sales to decide, with the request's id. A result newer than this FE is
 * UNKNOWN, and the screen simply re-reads the order. The `order` echo is not read.
 */
export const CANCELLATION_RESULTS = ["CANCELLED", "REQUESTED"] as const;

export const cancellationResultDtoSchema = z.object({
  result: tolerantEnum(CANCELLATION_RESULTS),
  requestId: beId().nullish(),
});
