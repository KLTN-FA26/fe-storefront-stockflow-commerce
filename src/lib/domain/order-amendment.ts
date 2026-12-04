import { z } from "zod";

import { beId } from "@/lib/validation/primitives";

/** BE OrderSupplementViews: customer order and contract fields. */
export const appliedOrderAmendmentSchema = z.object({
  supplementQuoteId: beId(),
  supplementNumber: z.string(),
  appliedAt: z.string(),
  totalBefore: z.number(),
  totalAfter: z.number(),
  contractRevision: z.number().int().nullish(),
});
export const openOrderSupplementSchema = z.object({
  quoteId: beId(),
  quoteNumber: z.string().nullish(),
  status: z.string(),
  visibleToCustomer: z.boolean(),
});
/**
 * BE SalesContracts.OpenSupplement (the contract's own copy): no `status`, unlike the order's. Its own
 * lenient schema, so a contract with a supplement open still parses.
 */
export const contractOpenSupplementSchema = z.object({
  quoteId: beId(),
  quoteNumber: z.string().nullish(),
  visibleToCustomer: z.boolean(),
});
export const contractRevisingForSchema = z.object({
  supplementQuoteId: beId(),
  supplementNumber: z.string(),
  revision: z.number().int(),
  appliedAt: z.string(),
});
