/**
 * Payloads of the four cards the chat overhaul adds (CHAT-HOP-DONG D11, kltn-docs 16 §4.5–§4.6, 17 §4.8, §4.10,
 * §4.15): a cancellation request, a return request, a failed delivery and the printing progress of a delivery
 * batch. One card per document, updated in place as the document moves; none carries a customer action (16 BR-03:
 * the decision belongs to the order module, the customer acts on the order page). P7's DELIVERY_SHORTFALL is
 * information only too since GT-43 (14/12/2026): Sales agree the direction with the customer and record it. Every key
 * the BE may omit is `.nullish()`; a payload that does not parse falls back to the card's text, as every other card does.
 */

import { z } from "zod";

import {
  customerShortfallCardSchema,
  type CustomerShortfallCard,
} from "@/lib/domain/shortfall-card";

import { cardViewOf, type ChatCardView as DocumentCardView } from "./card-payloads";

const id = z.string().min(1);
const text = z.string().nullish();
const count = z.number().int().nullish();
const money = z.number().nullish();

/** D11.1 CANCELLATION_REQUEST: `status` PENDING / APPROVED / REJECTED / EXPIRED. */
export const cancellationRequestCardPayloadSchema = z.object({
  requestId: id,
  orderId: id,
  orderNumber: text,
  status: z.string(),
  reasonCode: text,
  requestedAt: text,
  decidedAt: text,
  /** Sales' answer; for EXPIRED it is system text, so the card shows it only for a decision. */
  decisionNote: text,
  /** What the business keeps for the work already done (17 §4.8), when the request was approved with a fee. */
  retainedAmount: money,
  currency: text,
});

/** D11.2 RETURN_REQUEST: the return request's own status (17 §4.10, BE `ReturnStatus`). */
export const returnRequestCardPayloadSchema = z.object({
  returnRequestId: id,
  rmaNumber: text,
  orderId: id,
  orderNumber: text,
  status: z.string(),
  returnDeadline: text,
  lines: z
    .array(
      z.object({
        sku: z.string(),
        productName: text,
        requestedQuantity: count,
        approvedQuantity: count,
      }),
    )
    .nullish()
    .transform((lines) => lines ?? []),
  refundedAmount: money,
  currency: text,
  updatedAt: text,
});

/**
 * D11.3 DELIVERY_FAILURE (P7 — 17 §5.7): OPEN → REDELIVERY / AWAITING_CUSTOMER → REDELIVERED, or CANCELLED. No internal
 * note, no fault group, no cartons (16 BR-07).
 */
export const deliveryFailureCardPayloadSchema = z.object({
  caseId: id,
  awaitingReceipt: z.boolean().nullish(),
  dueAt: text,
  orderId: id,
  orderNumber: text,
  shipmentCode: text,
  status: z.string(),
  reasonCode: text,
  /** ALONE: a trip of its own; WITH_BATCH: with delivery batch `travelsWithBatchSeq`. */
  redeliveryMode: text,
  /** P7: the decision in force (REDELIVER_SEPARATE / _WITH_NEXT_BATCH / _NEW_ADDRESS / HOLD_FOR_CUSTOMER / TERMINATE). */
  decision: text,
  travelsWithBatchSeq: count,
  /** The failed trip's fee, VAT included (REFUSED / WRONG_ADDRESS only). */
  feeGross: money,
  currency: text,
  redeliveredShipmentCode: text,
  updatedAt: text,
});

/** D11.4 PRODUCTION_PROGRESS: customer-safe milestones of one batch's printing; no producer, no cost (17 BR-36). */
export const productionProgressCardPayloadSchema = z.object({
  /** Staff document: kept for parsing, never shown (SF-UX-25). */
  productionOrderId: text,
  orderId: id,
  orderNumber: text,
  batchSeq: count,
  stage: z.string(),
  expectedCompletionDate: text,
  cartonsOrdered: count,
  cartonsReceived: count,
  updatedAt: text,
});

export type CancellationRequestCardPayload = z.infer<typeof cancellationRequestCardPayloadSchema>;
export type ReturnRequestCardPayload = z.infer<typeof returnRequestCardPayloadSchema>;
export type DeliveryFailureCardPayload = z.infer<typeof deliveryFailureCardPayloadSchema>;
export type ProductionProgressCardPayload = z.infer<typeof productionProgressCardPayloadSchema>;

export type AfterSalesCardView =
  | { type: "DELIVERY_SHORTFALL"; payload: CustomerShortfallCard }
  | { type: "CANCELLATION_REQUEST"; payload: CancellationRequestCardPayload }
  | { type: "RETURN_REQUEST"; payload: ReturnRequestCardPayload }
  | { type: "DELIVERY_FAILURE"; payload: DeliveryFailureCardPayload }
  | { type: "PRODUCTION_PROGRESS"; payload: ProductionProgressCardPayload };

/** The typed view of one of the four kinds; null for another kind or a payload that does not parse. */
export function afterSalesCardViewOf(kind: string, payload: unknown): AfterSalesCardView | null {
  switch (kind) {
    case "CANCELLATION_REQUEST": {
      const parsed = cancellationRequestCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: kind, payload: parsed.data } : null;
    }
    case "RETURN_REQUEST": {
      const parsed = returnRequestCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: kind, payload: parsed.data } : null;
    }
    case "DELIVERY_FAILURE": {
      const parsed = deliveryFailureCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: kind, payload: parsed.data } : null;
    }
    case "PRODUCTION_PROGRESS": {
      const parsed = productionProgressCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: kind, payload: parsed.data } : null;
    }
    // P7 (16 §4.6 bước 22a): thẻ "Giao thiếu N thùng" — ASSUMPTION: CardKind "DELIVERY_SHORTFALL", payload = thẻ của khách
    case "DELIVERY_SHORTFALL": {
      const parsed = customerShortfallCardSchema.safeParse(payload);
      return parsed.success ? { type: kind, payload: parsed.data } : null;
    }
    default:
      return null;
  }
}

/** Every card the storefront draws: the document cards of `card-payloads.ts` and the four above. */
export type ChatCardView = DocumentCardView | AfterSalesCardView;

/** The typed view of any card: one of the four above, else `cardViewOf` (UNKNOWN for what neither reads). */
export const chatCardViewOf = (kind: string, payload: unknown): ChatCardView =>
  afterSalesCardViewOf(kind, payload) ?? cardViewOf(kind, payload);
