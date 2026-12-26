import { z } from "zod";

// What the BE sends of a design's print choice and of its last return (FE-02 §A9, BE feat/design-print-methods,
// `DesignDraftResponse.print` / `.lastReturn`). The BE omits null fields (`non_null`), so every optional one is
// `.nullish()`; enums the BE may extend stay plain strings.

/** One REVIEW flag frozen at submit (`print.reviewFlags[]`): no level, every one is "Cần soát". */
const reviewFlagDtoSchema = z.object({
  rule: z.string().min(1),
  surfaceCode: z.string().nullish(),
  elementId: z.string().nullish(),
  estimated: z.number().nullish(),
  limit: z.number().nullish(),
  message: z.string().nullish(),
  values: z.record(z.string(), z.unknown()).nullish(),
});

/** `print.confirmed`: what the Production Coordinator confirmed at approval (APPROVED only). */
const confirmedPrintDtoSchema = z.object({
  methodCode: z.string().min(1),
  methodName: z.string().min(1),
  layout: z.string().min(1),
  colourCount: z.number().int(),
  plateCount: z.number().int(),
  /** Left out while within the limit. */
  overLimitReason: z.string().nullish(),
  ruleFingerprint: z.string().nullish(),
});

/** `print`: null (left out) before the customer picks a print method. */
export const designPrintDtoSchema = z.object({
  methodCode: z.string().min(1),
  methodName: z.string().min(1),
  /** `ONE_SIDE` · `TWO_SIDES` · `FULL_WRAP`. */
  layout: z.string().min(1),
  /** Counted at submit; left out before. */
  countedColours: z.number().int().nullish(),
  reviewFlags: z.array(reviewFlagDtoSchema).nullish(),
  /** Of the current print option; left out once it is no longer offered. */
  maxColours: z.number().int().nullish(),
  overLimitPolicy: z.string().nullish(),
  /** The kind of product printed on (`parametric-box`); left out by a BE older than the box with six faces. */
  modelKind: z.string().nullish(),
  confirmed: confirmedPrintDtoSchema.nullish(),
});
export type DesignPrintDto = z.infer<typeof designPrintDtoSchema>;

/** `lastReturn.issues[]`: one problem the reviewer pointed at, on an element when `elementId` is set. */
const returnIssueDtoSchema = z.object({
  rule: z.string().min(1),
  surfaceCode: z.string().nullish(),
  elementId: z.string().nullish(),
  note: z.string().nullish(),
});

/**
 * `lastReturn` (a returned DRAFT only): `SALES_RETURNED` = Sale sent it back, `RETURNED` = the Production Coordinator.
 * A suggested print choice comes as a pair.
 */
export const designLastReturnDtoSchema = z.object({
  decision: z.string().min(1),
  notes: z.string().nullish(),
  returnedBy: z.string().nullish(),
  returnedAt: z.string().min(1),
  issues: z.array(returnIssueDtoSchema).nullish(),
  suggestedPrintMethodCode: z.string().nullish(),
  suggestedPrintLayout: z.string().nullish(),
});
export type DesignLastReturnDto = z.infer<typeof designLastReturnDtoSchema>;
