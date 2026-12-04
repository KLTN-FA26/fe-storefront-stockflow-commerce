import { z } from "zod";

import { beId } from "@/lib/validation/primitives";

import { alreadyOnDtoSchema } from "./quote-options-schemas";
import { projectQuoteRequestDtoSchema } from "./quote-request-schemas";

/** BE DesignQuoteOptionsResponse; NON_NULL fields may be omitted. */
export const quoteOptionsDtoSchema = z.object({
  project: z.object({ id: beId(), name: z.string(), status: z.string() }),
  deliveryAddress: z.object({ id: beId().nullish(), label: z.string().nullish() }),
  openRequest: projectQuoteRequestDtoSchema.nullish(),
  deals: z.array(
    z.object({
      kind: z.string(),
      quoteId: beId().nullish(),
      baseQuoteId: beId().nullish(),
      supplementNumber: z.string().nullish(),
      quoteNumber: z.string().nullish(),
      quoteVersion: z.number().int().nonnegative(),
      status: z.string(),
      orderNumber: z.string().nullish(),
      contractStatus: z.string().nullish(),
      deliveryAddressId: beId().nullish(),
      deliveryAddressLabel: z.string().nullish(),
      mergeable: z.boolean(),
      notMergeableReason: z.string().nullish(),
      pendingMergeAsk: beId().nullish(),
    }),
  ),
  designs: z.array(
    z.object({
      designId: beId(),
      name: z.string(),
      customerSku: z.string().nullish(),
      status: z.string(),
      alreadyOn: z.array(alreadyOnDtoSchema),
    }),
  ),
});
export type QuoteOptions = z.infer<typeof quoteOptionsDtoSchema>;
export type QuoteDeal = QuoteOptions["deals"][number];
