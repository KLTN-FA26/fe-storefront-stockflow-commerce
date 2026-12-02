import { z } from "zod";

import { pageResponseSchema } from "@/lib/api/page-response";
import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

import { customerDeliveryFailureDtoSchema } from "./delivery-failure-schemas";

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

const isKnownOrderStatus = (status: string): status is KnownOrderStatus =>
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

/** BE CustomerOrders.ProductionState; NOT_REQUIRED is a line of stock goods. */
export const PRODUCTION_STATES = [
  "NOT_REQUIRED",
  "NOT_STARTED",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
] as const;
export const productionStateSchema = tolerantEnum(PRODUCTION_STATES);

/** What an ON_HOLD order is waiting for, as the customer may be told (never the internal reason). */
// D58: AWAITING_DELIVERY_DECISION — đơn giữ vì hàng giao chưa thành công, chờ khách chọn giao lại / huỷ phần chưa giao
export const HOLD_REASONS = [
  "AWAITING_CREDIT_APPROVAL",
  "UNDER_REVIEW",
  "AWAITING_DELIVERY_DECISION",
] as const;
export const holdReasonSchema = tolerantEnum(HOLD_REASONS);

/** BE order.api.CancellationReasonCode (SCRUM-460). */
export const CANCELLATION_REASON_CODES = [
  "CUSTOMER_REQUEST",
  "PAYMENT_NOT_RECEIVED",
  "PAYMENT_FAILED",
  "OUT_OF_STOCK",
  "SUSPECTED_FRAUD",
  "CREDIT_REJECTED",
  "DUPLICATE_ORDER",
  "PRODUCTION_ISSUE",
  "OTHER",
] as const;
export type KnownCancellationReasonCode = (typeof CANCELLATION_REASON_CODES)[number];
export const cancellationReasonCodeSchema = tolerantEnum(CANCELLATION_REASON_CODES);

// ── DTOs — mirror BE CustomerOrderCardResponse / CustomerOrderDetailResponse. Jackson runs with
// `default-property-inclusion: non_null`, so every nullable field may be absent from the JSON,
// not just null. ──

// ISO 4217 code; the storefront only sells in VND today.
const currencySchema = z.enum(["VND", "USD", "CNY"]);
const instantSchema = z.iso.datetime({ offset: true });

/** BE OrderResponse.Address, as the customer detail returns it. */
export const orderAddressDtoSchema = z.object({
  recipientName: z.string(),
  phone: z.string(),
  line1: z.string(),
  line2: z.string().nullish(),
  wardCode: z.string(),
  wardName: z.string(),
  provinceCode: z.string(),
  provinceName: z.string(),
  countryCode: z.string(),
  postalCode: z.string().nullish(),
});

/** One row of GET /orders/me (CustomerOrderCardResponse): no lines, only their count. */
export const orderCardDtoSchema = z.object({
  orderId: beId(),
  orderNumber: z.string().min(1),
  status: orderStatusSchema,
  statusGroup: orderStatusGroupSchema,
  total: z.number().nonnegative(),
  currency: currencySchema,
  placedAt: instantSchema,
  lineCount: z.number().int().nonnegative(),
  deliveryState: deliveryStateSchema.nullish(),
  // BE PR #497, optional until it ships: the first line's design name, else its SKU; null for an
  // order with no line.
  firstItemName: z.string().nullish(),
});

export const orderLineDtoSchema = z.object({
  lineId: beId(),
  sku: z.string().min(1),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
  lineTotal: z.number().nonnegative(),
  designSnapshotId: beId().nullish(),
  /** 4B-2 (14 BR-08): cartons ordered; `quantity` is cartons × unitsPerCarton pieces. */
  cartons: z.number().int().nullish(),
  unitsPerCarton: z.number().int().nullish(),
  // R5-3, optional: the design printed on it and a short-lived preview URL (null when none).
  designName: z.string().nullish(),
  previewUrl: z.string().nullish(),
  // BE CustomerOrderLine: the product the SKU belongs to and the SKU's own (variant) name - the
  // customer does not know their SKUs by code. Null for a SKU the catalogue does not know.
  productName: z.string().nullish(),
  variantName: z.string().nullish(),
  // Only a line printed to the customer's design carries production progress.
  production: z
    .object({ state: productionStateSchema, goodQuantity: z.number().int().nonnegative() })
    .nullish(),
});

/** BE order.api.DeliveryFailureReason: why staff recorded a delivery as failed. */
export const DELIVERY_FAILURE_REASONS = [
  "CUSTOMER_ABSENT",
  "REFUSED",
  "WRONG_ADDRESS",
  "LOST",
  "DAMAGED",
  "OTHER",
] as const;
export const deliveryFailureReasonSchema = tolerantEnum(DELIVERY_FAILURE_REASONS);

/**
 * What one shipment carried of an order line (BE CustomerOrderShipmentLine, WF-05 TH-1).
 * `returnableQuantity` is the most a return opened now against this shipment may claim — the bound
 * the BE enforces (RETURN_QUANTITY_EXCEEDED); 0 when none can be claimed now (not delivered, window
 * closed, a return of the line already open on this shipment, every unit claimed).
 */
export const orderShipmentLineDtoSchema = z.object({
  orderLineId: beId(),
  sku: z.string().nullish(),
  quantity: z.number().int().nonnegative(),
  returnableQuantity: z.number().int().nonnegative(),
  // As on the order's lines[]: the return form names what it returns without a lookup.
  productName: z.string().nullish(),
  variantName: z.string().nullish(),
});

/**
 * One handed-over shipment of the order detail (BE CustomerOrderShipment, G4-2a): HANDED_OVER,
 * DELIVERED, DELIVERY_FAILED or RETURNED. `shipmentId` (BE PR #369, WF-05 TH-1) is what a return on
 * an order delivered in several shipments must name; null only for the one shipment the BE makes up
 * from the order's milestones. Every field but the status may be absent (NON_NULL, older BE).
 */
export const orderShipmentDtoSchema = z.object({
  shipmentId: beId().nullish(),
  shipmentCode: z.string().nullish(),
  status: z.string(),
  packageCount: z.number().int().nullish(),
  carrierName: z.string().nullish(),
  handedOverAt: instantSchema.nullish(),
  // When staff recorded the latest outcome; the return window of a DELIVERED shipment runs from it.
  outcomeAt: instantSchema.nullish(),
  // Set once a delivery failed; kept after a retry delivered it.
  failureReason: deliveryFailureReasonSchema.nullish(),
  deliveryMode: deliveryModeSchema.nullish(),
  // What it carried, line by line (for an order that left as a whole: the order's lines). Absent
  // on an older BE: the return form then bounds each line by the whole order.
  lines: z.array(orderShipmentLineDtoSchema).nullish(),
});

/**
 * BE fulfillment OrderShippingTracking (GET /fulfillment/orders/me/{orderId}/vehicles, kltn-docs 17
 * BR-27 / §5.2): one entry per vehicle that left with goods of the order. NON_NULL drops absent
 * fields (a carrier without a waybill yet, a vehicle without a plate). Never the driver, the waybill
 * files or the proof of delivery. Milestone and shipment status are strings the carrier / warehouse
 * set; a value newer than this FE falls back to "UNKNOWN" instead of failing the page.
 */
// BE #569 (manual shipping): the Warehouse Manager records only PICKED_UP / IN_TRANSIT; other values read as "UNKNOWN".
export const VEHICLE_MILESTONES = ["PICKED_UP", "IN_TRANSIT"] as const;
export const VEHICLE_SHIPMENT_STATUSES = [
  "READY_TO_DISPATCH",
  "HANDED_OVER",
  "DELIVERED",
  "DELIVERY_FAILED",
  "RETURNED",
  "CANCELLED",
] as const;

export const vehicleMilestoneDtoSchema = z.object({
  milestone: tolerantEnum(VEHICLE_MILESTONES),
  at: instantSchema,
});

export const vehicleShipmentDtoSchema = z.object({
  shipmentCode: z.string().min(1),
  status: tolerantEnum(VEHICLE_SHIPMENT_STATUSES),
  outcomeAt: instantSchema.nullish(),
});

export const orderVehicleDtoSchema = z.object({
  loadCode: z.string().min(1),
  carrierName: z.string().nullish(),
  waybillNo: z.string().nullish(),
  vehiclePlate: z.string().nullish(),
  handedOverAt: instantSchema.nullish(),
  milestones: z.array(vehicleMilestoneDtoSchema).nullish(),
  shipments: z.array(vehicleShipmentDtoSchema).nullish(),
});

export const orderVehiclesDtoSchema = z.array(orderVehicleDtoSchema);

export const orderTimelineEntryDtoSchema = z.object({
  status: orderStatusSchema,
  statusGroup: orderStatusGroupSchema,
  occurredAt: instantSchema,
  // Set only on the cancellation step.
  reasonCode: cancellationReasonCodeSchema.nullish(),
});

/**
 * BE CancellationRequestStatus. PENDING until Sales decide; EXPIRED is closed by the system (no
 * decider) because the order was packed, handed over, delivered or cancelled first (BE PR #144).
 */
export const CANCELLATION_REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXPIRED",
] as const;
export const cancellationRequestStatusSchema = tolerantEnum(CANCELLATION_REQUEST_STATUSES);

/** The order detail's `cancellationRequest` (CustomerOrderDetailResponse): the latest request and its decision. */
export const cancellationRequestDtoSchema = z.object({
  status: cancellationRequestStatusSchema,
  reasonCode: cancellationReasonCodeSchema.nullish(),
  // What the customer wrote.
  note: z.string().nullish(),
  requestedAt: instantSchema,
  // Set once Sales decided (or the system closed it).
  decidedAt: instantSchema.nullish(),
  // What Sales answered. For EXPIRED it is English system text: never shown, labels.ts explains instead.
  decisionNote: z.string().nullish(),
});

/**
 * What the customer may do with the order now (BE CustomerOrderAllowedActions): cancel at once, or ask
 * Sales to cancel. Ordering again is a conversation with Sales, not an action on the order (13 §3).
 */
export const orderAllowedActionsDtoSchema = z.object({
  cancel: z.boolean().catch(false),
  requestCancellation: z.boolean().catch(false),
});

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
  // Oldest first.
  timeline: z.array(orderTimelineEntryDtoSchema).nullish(),
  deliveryState: deliveryStateSchema.nullish(),
  // The order-level mode the coordinator set (BE SCRUM-209); absent on an older BE.
  deliveryMode: deliveryModeSchema.nullish(),
  // Oldest first; empty until the first handover. Absent on an older BE.
  shipments: z.array(orderShipmentDtoSchema).nullish(),
  // D58 §3.6: one entry per lot the carrier brought back; empty when none. Absent on an older BE.
  deliveryFailures: z.array(customerDeliveryFailureDtoSchema).nullish(),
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
    message: "Vui lòng nhập lý do khi chọn “Lý do khác”.",
  });

/** The dialog's form: the reasons a customer can give, and a note that OTHER cannot do without. */
export const cancellationFormSchema = z
  .object({
    reasonCode: z.enum(CUSTOMER_CANCELLATION_REASONS),
    note: z.string().trim().max(CANCELLATION_NOTE_MAX, "Tối đa 1000 ký tự"),
  })
  .refine((form) => form.reasonCode !== "OTHER" || form.note.length > 0, {
    path: ["note"],
    message: "Vui lòng nhập lý do khi chọn “Lý do khác”.",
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
