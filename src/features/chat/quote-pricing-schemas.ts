import { z } from "zod";

import { quoteDeliveryAddressDtoSchema } from "@/lib/domain/quote-delivery-address";
import { quoteShippingFeeDetailDtoSchema } from "@/lib/domain/quote-shipping-fee";

const id = z.string().min(1);

/**
 * What the QUOTE card's acceptance dialog reads from `GET /quotes/{id}` (BE QuoteResponse): the card payload
 * (B.7.3) has neither whether each line may still be bought, nor the design printed on it, nor the fee lines
 * and the money breakdown (the shipping fee among them, VC-1), nor the delivery address the fee was priced
 * for. Only what the dialog shows; the quote page parses the whole response.
 */
export const quotePricingDtoSchema = z.object({
  id,
  lines: z.array(
    z.object({
      id,
      lineNo: z.number().int(),
      sku: z.string(),
      // The design printed on the goods and its preview image, as on the quote page (SF#67).
      designName: z.string().nullish(),
      previewUrl: z.string().nullish(),
      unitsPerCarton: z.number().int().nullish(),
      // WF-02 FE-1: whether the SKU may still be bought (PURCHASABLE, PRODUCT_DISCONTINUED, …);
      // null on a legacy line.
      purchasability: z.string().nullish(),
      // Pricing plan 2026-12-03 §4: a surcharge per carton and its reason; absent for none.
      cartonSurchargePerCarton: z.number().nullish(),
      cartonSurchargeReason: z.string().nullish(),
    }),
  ),
  // BE QuoteResponse.Fee: each fee line by kind (PLATE_FEE, SHIPPING_FEE…), amount before VAT.
  fees: z
    .array(
      z.object({
        id: z.string().nullish(),
        kind: z.string().nullish(),
        amount: z.number().nullish(),
        // CARTON_SURCHARGE only: why, its price per carton and the line's cartons.
        reason: z.string().nullish(),
        cartonSurchargePerCarton: z.number().nullish(),
        cartons: z.number().int().nullish(),
      }),
    )
    .nullish()
    .transform((fees) => fees ?? []),
  // BE QuoteResponse.proposed: goods, fees, VAT and the total with it; a part not known yet is absent.
  proposed: z
    .object({
      subtotal: z.number().nullish(),
      fees: z.number().nullish(),
      tax: z.number().nullish(),
      total: z.number().nullish(),
    })
    .nullish(),
  // VC-8: the delivery address the offer was priced for; accepting confirms it. Absent on an older quote.
  deliveryAddress: quoteDeliveryAddressDtoSchema.nullish(),
  // Pricing plan 2026-12-03 §2: how the shipping fee was computed. Absent when none was priced.
  shippingFeeDetail: quoteShippingFeeDetailDtoSchema.nullish(),
});
