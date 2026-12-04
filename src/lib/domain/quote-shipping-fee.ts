// The shipping fee by distance band × m³ behind a quote's SHIPPING_FEE (BE QuoteResponse.ShippingFeeDetail,
// pricing plan 2026-12-03 §2; owner decision Q3: the customer sees the detail). The customer reads the one
// kept when the offer was sent. Shared by the quote page and the chat QUOTE card's acceptance dialog
// (features must not import each other), so both explain the fee in the same words.

import { z } from "zod";

import { tolerantEnum } from "@/lib/validation/tolerant-enum";

/** ROAD and BAND_BY_HAND priced the fee; the rest say why nothing was priced. */
export const QUOTE_SHIPPING_FEE_STATUSES = [
  "ROAD",
  "BAND_BY_HAND",
  "NO_ORIGIN",
  "NO_DESTINATION",
  "UNAVAILABLE",
  "NOTHING_ESTIMABLE",
  // Pricing round 2 item 5: a SKU's carton has no size yet (`unmeasuredSkus`); nothing is priced.
  "INCOMPLETE",
] as const;

const money = z.number().nullish();

/**
 * One delivery batch: subtotal = dropFee + volumeFee + extraKmFee, then the minimum and rounding.
 * `chargedFee` (item 11): what the offer charges for the batch - each line's shipping surcharge per
 * carton × its cartons in it; absent when Sales typed the fee rather than deriving it from the lines.
 */
export const quoteShippingFeeBatchDtoSchema = z.object({
  batchNo: z.number().int(),
  volumeM3: z.number().nullish(),
  dropFee: money,
  volumeFee: money,
  extraKmFee: money,
  subtotal: money,
  minimumApplied: z.boolean().catch(false),
  fee: money,
  chargedFee: money,
});

/**
 * BE QuoteResponse.ShippingFeeDetail. Jackson drops nulls (`non_null`), so a figure not priced is absent.
 * `distanceFee` is the batches' sum by the policy; `shippingFee` the quote's SHIPPING_FEE as it stands,
 * which Sales may set to another figure (14 BR-20): that one is what the customer pays.
 */
export const quoteShippingFeeDetailDtoSchema = z.object({
  revision: z.number().int().nullish(),
  sent: z.boolean().optional(),
  policyId: z.string().nullish(),
  policyVersionNo: z.number().int().nullish(),
  status: tolerantEnum(QUOTE_SHIPPING_FEE_STATUSES),
  km: z.number().nullish(),
  bandCode: z.string().nullish(),
  bandChosenByHand: z.boolean().catch(false),
  batches: z
    .array(quoteShippingFeeBatchDtoSchema)
    .nullish()
    .transform((batches) => batches ?? []),
  distanceFee: money,
  shippingFee: money,
  computedAt: z.string().nullish(),
  // The SKUs whose carton cannot be measured: status INCOMPLETE, nothing priced (pricing round 2 item 5).
  unmeasuredSkus: z.array(z.string()).nullish(),
  // shippingFee - distanceFee (item 11): the surcharges are the fee shared by volume, rounded UP per
  // carton, so the fee charged is at least the fee computed. Null when nothing was priced.
  roundingDifference: money,
});

export type QuoteShippingFeeDetail = z.infer<typeof quoteShippingFeeDetailDtoSchema>;
export type QuoteShippingFeeBatch = z.infer<typeof quoteShippingFeeBatchDtoSchema>;

/** Why the fee was not priced, or null when it was (ROAD, BAND_BY_HAND). */
export type ShippingFeeNotPriced = Exclude<
  QuoteShippingFeeDetail["status"],
  "ROAD" | "BAND_BY_HAND"
>;

export const isShippingFeePriced = (
  status: QuoteShippingFeeDetail["status"],
): status is "ROAD" | "BAND_BY_HAND" => status === "ROAD" || status === "BAND_BY_HAND";

/**
 * What the detail shows: the binding total (the quote's SHIPPING_FEE; the policy's sum only when the BE
 * sent no fee); `charged` when the fee is the lines' surcharges (every batch has its `chargedFee`), with
 * `roundingUp` what their rounding up per carton adds over the policy's sum; `adjusted` when Sales typed
 * a fee that differs from the policy's sum.
 */
export function shippingFeeDetailFigures(detail: QuoteShippingFeeDetail) {
  const total = detail.shippingFee ?? detail.distanceFee ?? null;
  const charged =
    detail.batches.length > 0 && detail.batches.every((batch) => batch.chargedFee != null);
  const differs =
    detail.shippingFee != null &&
    detail.distanceFee != null &&
    detail.shippingFee !== detail.distanceFee;
  const roundingUp =
    charged && detail.roundingDifference != null && detail.roundingDifference > 0
      ? detail.roundingDifference
      : null;
  return {
    total,
    charged,
    roundingUp,
    adjusted: differs && !charged,
    unmeasuredSkus: (detail.unmeasuredSkus ?? []).filter((sku) => sku.trim().length > 0),
  };
}
