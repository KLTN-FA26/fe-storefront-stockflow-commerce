import { z } from "zod";

/**
 * One fee line of the order (BE CustomerOrderDetailResponse.Fee): PLATE_FEE, SHIPPING_FEE or CARTON_SURCHARGE
 * (pricing plan 2026-12-03 §4), its amount before VAT and the VAT. The kind stays a string: a kind newer than
 * this FE reads "Phí khác" (`quoteFeeLabel`) rather than failing the order.
 */
export const orderFeeDtoSchema = z.object({
  kind: z.string().nullish(),
  sku: z.string().nullish(),
  amount: z.number().nullish(),
  taxRate: z.number().nullish(),
  taxAmount: z.number().nullish(),
  // CARTON_SURCHARGE only (BE CustomerOrderDetailResponse.Fee, pricing round 2 item 7): the price per
  // carton, why, and the cartons it is charged on (amount = per carton × cartons); null on every other
  // kind. `reason` is the quote fee's name for the same text, read too for an older copy.
  cartonSurchargePerCarton: z.number().nullish(),
  cartonSurchargeReason: z.string().nullish(),
  reason: z.string().nullish(),
  cartons: z.number().int().nullish(),
});

export type OrderFee = z.infer<typeof orderFeeDtoSchema>;
