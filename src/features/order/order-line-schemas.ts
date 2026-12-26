import { z } from "zod";
import { paymentProgressFields } from "@/lib/installments/schemas";
import { contractStatusSchema } from "./contract-document-schemas";

import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

import {
  orderStatusSchema,
  orderStatusGroupSchema,
  deliveryStateSchema,
} from "./order-status-schemas";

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
// D58: AWAITING_DELIVERY_DECISION — đơn giữ vì hàng giao chưa thành công, chờ khách chọn giao lại / hủy phần chưa giao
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

// ISO 4217 code as BE sends it (a plain String on the order): read as any string, so a currency this
// FE does not list never fails the order; the storefront only sells in VND today.
export const currencySchema = z.string();

export const instantSchema = z.iso.datetime({ offset: true });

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
  ...paymentProgressFields,
  contractStatus: contractStatusSchema.nullish(),
  orderId: beId(),
  orderNumber: z.string().min(1),
  status: orderStatusSchema,
  statusGroup: orderStatusGroupSchema,
  total: z.number().nonnegative(),
  currency: currencySchema,
  placedAt: instantSchema,
  lineCount: z.number().int().nonnegative(),
  deliveryState: deliveryStateSchema.nullish(),
  // BE CustomerOrderCardResponse (flow audit 2026-12-03 round 3, G3): what the first line is called -
  // its design, else "product (variant)", else the SKU code; null for an order with no line. Lenient:
  // an older BE omits it and the row says the line count alone.
  firstItemName: z.string().nullish(),
});

/**
 * FE-02 §A12, §B9 (`LinePrint`, SF-9): what the line's approved design is printed with; read-only - it never prices the
 * line nor blocks it. `belowMinimum`: the line's pieces are fewer than the method's minimum (a note, never a refusal).
 */
export const linePrintDtoSchema = z.object({
  methodCode: z.string().min(1),
  methodName: z.string().min(1),
  layout: z.string().min(1),
  colourCount: z.number().int(),
  plateCount: z.number().int(),
  /** The kind of product the design is on; left out by a BE older than the box with six faces. */
  modelKind: z.string().nullish(),
  minOrderQuantity: z.number().int().nullish(),
  belowMinimum: z.boolean().nullish(),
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
  /** FE-02 §A12: null / left out when the SKU has no design or the design no print facts. */
  print: linePrintDtoSchema.nullish(),
});

/** BE order.api.DeliveryFailureReason: why staff recorded a delivery as failed. */
export const DELIVERY_FAILURE_REASONS = [
  "CUSTOMER_ABSENT",
  "REFUSED",
  "WRONG_ADDRESS",
  // Part 5 (kltn-docs 09 §4.3 step 3): the vehicle broke down on the way — the seller's fault. LOST / DAMAGED stay for old data.
  "VEHICLE_ISSUE",
  "LOST",
  "DAMAGED",
  "OTHER",
] as const;

export const deliveryFailureReasonSchema = tolerantEnum(DELIVERY_FAILURE_REASONS);
