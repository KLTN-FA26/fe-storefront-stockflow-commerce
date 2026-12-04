import { z } from "zod";

import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

// A supplementary quote (flow audit 2026-12-03 §6, BE Quotes.SupplementView): what it does to the
// order it amends, and - on a standard quote whose order was amended - the supplements applied.
// Shared by the quote page and the order page (features must not import each other).

export const SUPPLEMENT_LINE_ROLES = ["KEEP", "CHANGE", "ADD"] as const;
export const supplementLineRoleSchema = tolerantEnum(SUPPLEMENT_LINE_ROLES);

export const supplementRemovalDtoSchema = z.object({
  orderLineId: beId(),
  sku: z.string(),
  cartonsBefore: z.number().int(),
  unitPriceBefore: z.number().nullish(),
  plateFeeRemoved: z.boolean().catch(false),
});

export const orderAmendmentDtoSchema = z.object({
  supplementQuoteId: beId(),
  quoteNumber: z.string(),
  contractRevision: z.number().int().nullish(),
  totalBefore: z.number().nullish(),
  totalAfter: z.number().nullish(),
  appliedAt: z.string().nullish(),
});

const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullish()
    .transform((items) => items ?? []);

/** `kind` SUPPLEMENT on a supplementary quote; STANDARD with `amendments` on an amended base quote. */
export const quoteSupplementDtoSchema = z.object({
  kind: tolerantEnum(["STANDARD", "SUPPLEMENT"]),
  baseQuoteId: beId().nullish(),
  amendsOrderId: beId().nullish(),
  amendsOrderNumber: z.string().nullish(),
  baseQuoteNumber: z.string().nullish(),
  supplementNo: z.number().int().nullish(),
  orderTotalBefore: z.number().nullish(),
  shippingFeeBefore: z.number().nullish(),
  amendments: list(orderAmendmentDtoSchema),
});

export type QuoteSupplement = z.infer<typeof quoteSupplementDtoSchema>;
export type OrderAmendment = z.infer<typeof orderAmendmentDtoSchema>;

/** `QT-20261203-0001-BS1` → `QT-20261203-0001`; null for a quote number of no supplement. */
export function baseQuoteNumberOf(quoteNumber: string): string | null {
  const match = /^(.+)-BS\d+$/.exec(quoteNumber);
  return match?.[1] ?? null;
}

/** The newest supplement applied to the order, or null. */
export const latestAmendment = (amendments: readonly OrderAmendment[] | undefined) =>
  amendments?.length ? (amendments[amendments.length - 1] ?? null) : null;
