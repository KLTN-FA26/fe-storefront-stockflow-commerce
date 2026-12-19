// What each delivery batch of a quote comes to (HOP-DONG-API 18/12 §6.7 `batchAmounts`): indicative only,
// the payment plan is the contract's. Shared by the quote page and the chat QUOTE card's acceptance dialog
// (features must not import each other), so both read and show the same table.

import { z } from "zod";

import { isoDate } from "@/lib/validation/primitives";

const money = z.number();

/** One line's share of a batch; price and amount absent while the line is unpriced. */
export const quoteBatchAmountLineDtoSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  cartons: z.number().int(),
  cartonPrice: money.nullish(),
  amount: money.nullish(),
});

/**
 * One batch: goods (Σ cartons × carton price), surcharge (Σ cartons × surcharge per carton), plate fees (all
 * in batch 1), VAT and the total. `deliveryDate` is the request's date for that batch, when it has one.
 */
export const quoteBatchAmountDtoSchema = z.object({
  batchNo: z.number().int().positive(),
  deliveryDate: isoDate.nullish(),
  cartons: z.number().int().nonnegative(),
  units: z.number().int().nonnegative(),
  goods: money,
  surcharge: money.catch(0),
  plateFees: money.catch(0),
  tax: money,
  total: money,
  lines: z
    .array(quoteBatchAmountLineDtoSchema)
    .nullish()
    .transform((lines) => lines ?? []),
});

/** The list as the BE sends it: empty while a line is unpriced, and absent on an older BE or quote. */
export const quoteBatchAmountsDtoSchema = z
  .array(quoteBatchAmountDtoSchema)
  .nullish()
  .transform((rows) => rows ?? []);

export type QuoteBatchAmount = z.infer<typeof quoteBatchAmountDtoSchema>;
