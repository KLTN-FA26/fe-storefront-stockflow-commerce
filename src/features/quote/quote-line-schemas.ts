import { z } from "zod";

import { supplementLineRoleSchema } from "@/lib/domain/quote-supplement";
import { PURCHASABILITY_VALUES } from "@/lib/domain/quote-purchasability";
import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

// BE QuoteController takes `@PathVariable UUID quoteId`: anything else answers 400, so an id from
// the URL is checked before it is sent.
export const quoteIdSchema = beId();

export const isValidQuoteId = (quoteId: string) => quoteIdSchema.safeParse(quoteId).success;

/**
 * BE order QuoteStatus (kltn-docs 14 §5.1). The BE reports a SENT quote past its validity as
 * EXPIRED on every read (QuoteService.view / list), before the sweep writes it down.
 */
export const QUOTE_STATUSES = [
  "DRAFT",
  "SENT",
  "CHANGES_REQUESTED",
  "ACCEPTED",
  "EXPIRED",
  "CANCELLED",
  "CONVERTED",
] as const;

export const quoteStatusSchema = tolerantEnum(QUOTE_STATUSES);

// ── DTOs — mirror BE QuoteResponse / QuoteRowResponse (plan Phụ lục A.1). Jackson runs with
// `default-property-inclusion: non_null`, so every nullable field may be absent, not just null.
// BigDecimal money and rates arrive as JSON numbers. ──

export const instantSchema = z.iso.datetime({ offset: true });

export const amountSchema = z.number();

export const projectFields = {
  projectId: beId().nullish(),
  projectName: z.string().nullish(),
  noProject: z.boolean().optional(),
};

/** A price break: from `minQuantity` cartons up, `unitPrice` VND per piece. */
export const quoteTierDtoSchema = z.object({
  minQuantity: z.number().int().positive(),
  unitPrice: amountSchema,
});

/**
 * One line (QuoteResponse.Line): cartons of the customer's own SKU priced per piece (14 BR-08).
 * `moq` is where the lowest tier starts; `taxRate` is a percentage (8 = 8 %, BE Vat.rate).
 * A legacy line (measure UNIT, before the 4B-2 rescope) has no cartons and is read only.
 */
export const quoteLineDtoSchema = z.object({
  amendment: z
    .object({
      role: supplementLineRoleSchema,
      orderLineId: beId().nullish(),
      cartonsBefore: z.number().int().nullish(),
      unitPriceBefore: z.number().nullish(),
    })
    .nullish(),
  id: beId(),
  lineNo: z.number().int().positive(),
  measure: tolerantEnum(["CARTON", "UNIT"]),
  sku: z.string().min(1),
  cartons: z.number().int().nullish(),
  unitsPerCarton: z.number().int().nullish(),
  units: z.number().int().nonnegative(),
  designSnapshotId: beId().nullish(),
  printSpec: z.string().nullish(),
  // R5-3, optional: the design's name and a short-lived preview URL (null when it has none).
  designName: z.string().nullish(),
  previewUrl: z.string().nullish(),
  // The product and variant names (BE QuoteResponse.Line): what a line without a design reads as (K8).
  productName: z.string().nullish(),
  variantName: z.string().nullish(),
  priced: z.boolean().catch(false),
  moq: z.number().int().nullish(),
  tiers: z
    .array(quoteTierDtoSchema)
    .nullish()
    .transform((tiers) => tiers ?? []),
  proposedUnitPrice: amountSchema.nullish(),
  proposedLineTotal: amountSchema.nullish(),
  acceptedCartons: z.number().int().nullish(),
  acceptedUnits: z.number().int().nullish(),
  acceptedUnitPrice: amountSchema.nullish(),
  acceptedLineTotal: amountSchema.nullish(),
  taxClass: z.string().nullish(),
  taxRate: z.number().nullish(),
  proposedTax: amountSchema.nullish(),
  acceptedTax: amountSchema.nullish(),
  // WF-02 FE-1: whether the SKU may still be bought; null on a legacy line (BE Purchasability).
  purchasability: tolerantEnum(PURCHASABILITY_VALUES).nullish(),
  // Pricing plan 2026-12-03 §4: a surcharge per carton Sales set, with the reason the customer reads;
  // both absent for none. Its money is the SKU's CARTON_SURCHARGE fee line.
  cartonSurchargePerCarton: amountSchema.nullish(),
  cartonSurchargeReason: z.string().nullish(),
  // HOP-DONG-API 18/12 §6.7: the line's cartons per delivery batch, in batch order.
  batchCartons: z.array(z.number().int().nonnegative()).nullish(),
});

/**
 * A fee line (QuoteResponse.Fee, 14 BR-17/BR-20): no cartons, never counted towards MOQ or tiers. A new quote
 * has PLATE_FEE and CARTON_SURCHARGE only (owner 18/12: the price is delivered); SHIPPING_FEE is kept so an
 * old quote's fee line still reads.
 */
export const QUOTE_FEE_KINDS = ["PLATE_FEE", "SHIPPING_FEE", "CARTON_SURCHARGE"] as const;

export const quoteFeeDtoSchema = z.object({
  id: beId(),
  kind: tolerantEnum(QUOTE_FEE_KINDS),
  sku: z.string().nullish(),
  amount: amountSchema.nullish(),
  taxClass: z.string().nullish(),
  taxRate: z.number().nullish(),
  tax: amountSchema.nullish(),
  // CARTON_SURCHARGE only: why, its price per carton and the line's cartons (amount = per carton × cartons).
  reason: z.string().nullish(),
  cartonSurchargePerCarton: amountSchema.nullish(),
  cartons: z.number().int().nullish(),
});

/** Goods, fees, VAT and the total with it; a part not known yet is absent, and so is the total. */
export const quoteTotalsDtoSchema = z.object({
  subtotal: amountSchema.nullish(),
  fees: amountSchema.nullish(),
  tax: amountSchema.nullish(),
  total: amountSchema.nullish(),
});

/** The order made from the quote. The customer only gets it once the order's contract is sent. */
export const quoteConvertedOrderDtoSchema = z.object({
  orderId: beId(),
  orderNumber: z.string().min(1),
  status: z.string(),
  total: amountSchema,
});

export const quoteTransitionDtoSchema = z.object({
  revision: z.number().int(),
  fromStatus: quoteStatusSchema.nullish(),
  toStatus: quoteStatusSchema,
  reason: z.string().nullish(),
  changedAt: instantSchema,
  changedBy: z.string().nullish(),
});
