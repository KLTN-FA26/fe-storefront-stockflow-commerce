import { z } from "zod";

import { id, text } from "./request-quote-payloads";

/** A photo or video of the round on the card (BE `SampleRoundCards.Media`); its link is asked for by id. */
export const sampleCardMediaSchema = z
  .array(
    z.object({
      id,
      fileName: text,
      contentType: text,
      video: z
        .boolean()
        .nullish()
        .transform((video) => video ?? false),
    }),
  )
  .nullish()
  .transform((media) => media ?? []);

/** One SKU of the round (BE `SampleRoundCards.Sku`, D137): its photos and the customer's answer. */
const skuObjectSchema = z.object({
  productionOrderLineId: text,
  sku: text,
  name: text,
  media: sampleCardMediaSchema,
  answer: text,
  note: text,
});

/** A card posted before D137 names its SKUs as plain codes: no line to answer, no photos of their own. */
const legacySkuSchema = z.string().transform((sku) => ({
  productionOrderLineId: null,
  sku,
  name: null,
  media: [],
  answer: null,
  note: null,
}));

const skuSchema = z.union([legacySkuSchema, skuObjectSchema]);

/** The card's SKUs, either shape; one the FE cannot read is left out rather than hiding the whole card. */
export const sampleCardSkusSchema = z
  .array(z.unknown())
  .nullish()
  .transform((skus) =>
    (skus ?? []).flatMap((sku) => {
      const parsed = skuSchema.safeParse(sku);
      return parsed.success ? [parsed.data] : [];
    }),
  );

export type SampleCardSku = z.infer<typeof sampleCardSkusSchema>[number];
