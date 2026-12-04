import { z } from "zod";

import { mergeAskStateSchema } from "@/lib/domain/quote-merge-ask";

export const id = z.string().min(1);

export const text = z.string().nullish();

export const count = z.number().int().nullish();

export const money = z.number().nullish();

export const requestAddressFields = { deliveryAddressId: text, deliveryAddressLabel: text };

/** B.7.1 QUOTE_REQUEST, design scope (`designRequestPayload`). */
export const designQuoteRequestPayloadSchema = z.object({
  scope: z.literal("DESIGN"),
  ...requestAddressFields,
  requestId: id,
  designId: id,
  designName: z.string(),
  designStatus: z.string(),
  sku: text,
  customerSku: text,
  returnReason: text,
  cartons: count,
  desiredDeliveryDate: text,
  /** Kế hoạch 2 §C: the dates suggested, ascending; absent when none were. */
  desiredDeliveryDates: z.array(z.string()).nullish(),
  requestStatus: text,
  requestedAt: text,
  quoteId: text,
  quoteNumber: text,
});

/** B.7.2 QUOTE_REQUEST, project scope: the request state is `status`, not `requestStatus`. */
export const projectQuoteRequestPayloadSchema = z.object({
  scope: z.literal("PROJECT"),
  ...requestAddressFields,
  requestId: id,
  projectId: id,
  projectName: z.string(),
  status: text,
  desiredDeliveryDate: text,
  /** Kế hoạch 2 §C: the dates suggested, ascending; absent when none were. */
  desiredDeliveryDates: z.array(z.string()).nullish(),
  requestedAt: text,
  lines: z
    .array(
      z.object({
        designId: id,
        designName: z.string(),
        designStatus: z.string(),
        customerSku: text,
        cartons: count,
      }),
    )
    .nullish()
    .transform((lines) => lines ?? []),
  quoteId: text,
  quoteNumber: text,
  outcome: text,
  merge: z
    .object({
      state: mergeAskStateSchema,
      quoteNumber: text,
      intoQuoteNumber: text,
      declineReason: text,
    })
    .nullish(),
});

/** B.7.3 QUOTE (`QuoteCards.Card` + quoteId + currency). `lines[].id` keys ACCEPT's cartons. */
export const quoteCardPayloadSchema = z.object({
  kind: text,
  baseNumber: text,
  projectId: text,
  projectName: text,
  revising: z.boolean().optional(),
  revisionCause: text,
  revisionNote: text,
  quoteId: id,
  number: z.string(),
  status: z.string(),
  revision: count,
  validUntil: text,
  requestedDeliveryDate: text,
  lines: z.array(
    z.object({
      id,
      lineNo: z.number().int(),
      // Lenient: a card names its line by `name`; a line without a SKU code yet must not drop the card.
      sku: z.string().nullish(),
      // BE QuoteCards.Line (flow audit 2026-12-03 round 3, G2): `name` is what the line is called - the design,
      // else "product (variant)", else the SKU code itself; the parts it was made of come along. All lenient: a card
      // stored before them has none.
      name: text,
      designName: text,
      productName: text,
      variantName: text,
      cartons: count,
      unitsPerCarton: count,
      units: count,
      unitPrice: money,
      lineTotal: money,
      acceptedCartons: count,
    }),
  ),
  proposedTotal: money,
  acceptedTotal: money,
  convertedOrderId: text,
  convertedOrderNumber: text,
  sentAt: text,
  version: z.number().int(),
  currency: text,
});
