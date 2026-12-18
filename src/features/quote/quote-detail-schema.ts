import { z } from "zod";

import { FLOW_TEXT } from "@/constants/quote-quote-detail-schema-text";

import { pageResponseSchema } from "@/lib/api/page-response";
import { quoteDeliveryAddressDtoSchema } from "@/lib/domain/quote-delivery-address";
import { quoteBatchAmountsDtoSchema } from "@/lib/domain/quote-batch-amounts";
import {
  supplementRemovalDtoSchema,
  quoteSupplementDtoSchema,
} from "@/lib/domain/quote-supplement";
import { beId, isoDate } from "@/lib/validation/primitives";

import {
  quoteIdSchema,
  quoteStatusSchema,
  instantSchema,
  amountSchema,
  projectFields,
  quoteLineDtoSchema,
  quoteFeeDtoSchema,
  quoteTotalsDtoSchema,
  quoteConvertedOrderDtoSchema,
  quoteTransitionDtoSchema,
} from "./quote-line-schemas";

/** GET /quotes/{id} (BE QuoteResponse). */
export const quoteDtoSchema = z.object({
  ...projectFields,
  revising: z.boolean().optional(),
  revisionCause: z.string().nullish(),
  revisionNote: z.string().nullish(),
  id: beId(),
  quoteNumber: z.string().min(1),
  customerId: beId(),
  status: quoteStatusSchema,
  revision: z.number().int().positive(),
  validUntil: instantSchema,
  terms: z.string().nullish(),
  requestedDeliveryDate: isoDate.nullish(),
  // QF (HOP-DONG-API-2 §C1): how many deliveries Sales plans and the province they go to, as the
  // offer was last sent; for reference only (QUYET-DINH C1). Absent when unset and on an older BE.
  plannedDeliveryBatches: z.number().int().positive().nullish(),
  deliveryProvinceCode: z.string().nullish(),
  deliveryProvinceName: z.string().nullish(),
  // VC-8: the delivery address of the offer as last sent; accepting confirms it. Absent on a quote sent
  // before VC-7 (and on an older BE): the page then shows nothing more than it did.
  deliveryAddress: quoteDeliveryAddressDtoSchema.nullish(),
  legacy: z.boolean().catch(false),
  lines: z.array(quoteLineDtoSchema),
  removals: z
    .array(supplementRemovalDtoSchema)
    .nullish()
    .transform((rows) => rows ?? []),
  fees: z
    .array(quoteFeeDtoSchema)
    .nullish()
    .transform((fees) => fees ?? []),
  priced: z.boolean().catch(false),
  proposed: quoteTotalsDtoSchema.nullish(),
  accepted: quoteTotalsDtoSchema.nullish(),
  proposedTotal: amountSchema.nullish(),
  acceptedTotal: amountSchema.nullish(),
  sentAt: instantSchema.nullish(),
  respondedAt: instantSchema.nullish(),
  customerFeedback: z.string().nullish(),
  cancellationReason: z.string().nullish(),
  convertedOrder: quoteConvertedOrderDtoSchema.nullish(),
  convertedAt: instantSchema.nullish(),
  history: z
    .array(quoteTransitionDtoSchema)
    .nullish()
    .transform((history) => history ?? []),
  createdAt: instantSchema,
  version: z.number().int().nonnegative(),
  // Flow audit 2026-12-03 §6: on a supplementary quote (QT-…-BSn) what it does to its order; on a
  // base quote whose order was amended, the supplements applied. Absent otherwise.
  supplement: quoteSupplementDtoSchema.nullish(),
  // HOP-DONG-API 18/12 §6.7: what each delivery batch comes to, indicative (the payment plan is the
  // contract's); empty while a line is unpriced, absent on an older BE.
  batchAmounts: quoteBatchAmountsDtoSchema,
  // True for a quote drawn from a pricing request: lines, cartons and batches are fixed.
  batchesFixed: z.boolean().catch(false),
});

/**
 * One row of GET /quotes (BE QuoteRowResponse). R5-2 adds, optionally, the total with VAT (accepted
 * once accepted, else proposed; absent while not priceable), the line count and line 1's design
 * name or SKU — an older BE sends none of them — and the number of the order made from it.
 */
export const quoteRowDtoSchema = z.object({
  kind: z.string().nullish(),
  baseQuoteId: beId().nullish(),
  ...projectFields,
  id: beId(),
  quoteNumber: z.string().min(1),
  customerId: beId(),
  status: quoteStatusSchema,
  revision: z.number().int().positive(),
  validUntil: instantSchema,
  sentAt: instantSchema.nullish(),
  convertedOrderId: beId().nullish(),
  createdAt: instantSchema,
  version: z.number().int().nonnegative(),
  total: amountSchema.nullish(),
  lineCount: z.number().int().nonnegative().nullish(),
  firstItemName: z.string().nullish(),
  // The number of the order `convertedOrderId` names; absent on the customer's copy while that order
  // is still a DRAFT (its contract not yet sent, 17 §5.2).
  convertedOrderNumber: z.string().min(1).nullish(),
  // BE PR #497, optional until it ships: that order's status now (an OrderStatus name, parsed
  // tolerantly); null exactly when convertedOrderNumber is.
  convertedOrderStatus: z.string().min(1).nullish(),
});

export const quoteProjectPageSchema = pageResponseSchema(
  z.object({ id: beId(), name: z.string() }),
);

export const quotePageDtoSchema = pageResponseSchema(quoteRowDtoSchema);

// ── Input — POST /quotes/{id}/acceptance and /change-request (BE QuoteRequests) ──

export const QUOTE_FEEDBACK_MAX = 2000;

/**
 * `{ version }`: the BE takes `lines` as optional and a line left out at the proposed cartons, which is
 * all the customer may accept (VC-16), so none is sent.
 */
export const quoteAcceptanceInputSchema = z.object({
  quoteId: quoteIdSchema,
  version: z.number().int().nonnegative(),
});

/** `{ version, feedback }`: feedback 1–2000 characters once trimmed (BE Quote.requestChanges). */
export const quoteChangeRequestInputSchema = z.object({
  quoteId: quoteIdSchema,
  version: z.number().int().nonnegative(),
  feedback: z.string().trim().min(1).max(QUOTE_FEEDBACK_MAX),
});

/** The change-request dialog's form. */
export const quoteFeedbackFormSchema = z.object({
  feedback: z
    .string()
    .trim()
    .min(1, FLOW_TEXT.quoteDetailSchemaText1)
    .max(QUOTE_FEEDBACK_MAX, FLOW_TEXT.quoteDetailSchemaText2(QUOTE_FEEDBACK_MAX)),
});
