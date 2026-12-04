import { z } from "zod";

import { beId } from "@/lib/validation/primitives";

export const whenAlreadyAskedSchema = z.enum(["REPLACE", "ADD", "SEPARATE"]);
export const alreadyOnDtoSchema = z.object({
  where: z.string(),
  requestId: beId().nullish(),
  quoteId: beId().nullish(),
  number: z.string().nullish(),
  baseQuoteId: beId().nullish(),
  cartons: z.number().int().nonnegative(),
});
export const quoteConflictDtoSchema = z.object({
  index: z.number().int().nonnegative(),
  baseQuoteId: beId().nullish(),
  designId: beId(),
  designName: z.string().nullish(),
  where: z.string(),
  requestId: beId().nullish(),
  quoteId: beId().nullish(),
  quoteNumber: z.string().nullish(),
  cartonsNow: z.number().int().nonnegative(),
  cartonsAsked: z.number().int().positive(),
  choices: z.array(z.string()).transform((choices) =>
    choices.flatMap((choice) => {
      const parsed = whenAlreadyAskedSchema.safeParse(choice);
      return parsed.success ? [parsed.data] : [];
    }),
  ),
  reason: z.string().nullish(),
});
export const quoteConflictsDetailsSchema = z.object({ conflicts: z.array(quoteConflictDtoSchema) });
export type QuoteConflict = z.infer<typeof quoteConflictDtoSchema>;
export type WhenAlreadyAsked = z.infer<typeof whenAlreadyAskedSchema>;
