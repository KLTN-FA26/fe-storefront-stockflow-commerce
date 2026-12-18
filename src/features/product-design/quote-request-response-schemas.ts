import { z } from "zod";

import { FLOW_TEXT } from "@/constants/product-design-quote-request-response-schemas-text";

import { quoteMergeAskDtoSchema } from "@/lib/domain/quote-merge-ask";
import { formatNumber } from "@/lib/format";
import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

import { alreadyOnDtoSchema } from "./quote-options-schemas";
import { MAX_QUOTE_CARTONS, vnToday } from "./quote-request-rules";
import { designStatusSchema } from "./schemas";

// A project's quote requests (docs 12 §4.8, §4.11; BE `DesignProjectQuoteRequestResponse`): only a
// project asks a quote (owner decision 2026-12-01; the single design's request is gone, BE PR #560).
// DTO: what the BE sends, parsed once in `api-quote-requests.ts`; the BE omits a null field, so what
// it may leave out is `.nullish()`. Fields no screen reads (customer, requester ids) are not listed.
// INPUT: what a request sends, and the dialogs' FORM schemas that turn typed text into it.

export const instant = z.string().min(1);

export const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, FLOW_TEXT.quoteRequestResponseSchemasText1);

/** BE `QuoteRequestStatus`: OPEN until Sales quote it or close it, or the customer empties it. */
export const quoteRequestStatusSchema = tolerantEnum(["OPEN", "CLOSED"]);

/**
 * How a closed request ended (R5-5): `QUOTED` when Sales answered it with a quote (`quoteId`,
 * `quoteNumber`), `CLOSED_BY_STAFF` when they closed it without one; none when the customer emptied
 * it. A value this build does not know reads as plainly closed.
 */
export const closedOutcomeFields = {
  closedOutcome: z.string().nullish(),
  quoteId: beId().nullish(),
  quoteNumber: z.string().nullish(),
};

/**
 * One design of a project request, as the design is NOW (16 BR-11); the BE sorts the lines by design
 * id, not by input order. A line names a design waiting for review, returned or approved (BR-25).
 */
export const projectQuoteRequestLineDtoSchema = z.object({
  designId: beId(),
  designName: z.string(),
  designStatus: designStatusSchema,
  /** The customer's own SKU: only once the design is APPROVED (12 BR-15). */
  customerSku: z.string().nullish(),
  /** While the design is a draft again after a return (B40). */
  returnReason: z.string().nullish(),
  cartons: z.number().int().positive(),
  alreadyOn: z.array(alreadyOnDtoSchema).optional(),
});

/** `DesignProjectQuoteRequestResponse`: the project's one quote request (BR-25). */
export const projectQuoteRequestDtoSchema = z.object({
  id: beId(),
  projectId: beId(),
  projectName: z.string(),
  desiredDeliveryDate: localDate.nullish(),
  /** Kế hoạch 2 §C: the dates suggested, ascending; left out when none were. */
  desiredDeliveryDates: z.array(localDate).nullish(),
  /** HOP-DONG-API 18/12 §10: how many deliveries the customer wants; absent when they did not say. */
  desiredBatchCount: z.number().int().positive().nullish(),
  deliveryAddressId: beId().nullish(),
  deliveryAddressLabel: z.string().nullish(),
  status: quoteRequestStatusSchema,
  /** Moves with every change of the request or of its lines; an edit sends it back (BE PR #560). */
  version: z.number().int().nonnegative(),
  /** "Đã duyệt x/y": Sales quote the request once every line is approved. */
  approvedCount: z.number().int().nonnegative(),
  lineCount: z.number().int().nonnegative(),
  requestedAt: instant,
  closedAt: instant.nullish(),
  ...closedOutcomeFields,
  lines: z.array(projectQuoteRequestLineDtoSchema),
  /** Flow audit §4.1: the merge ask this request is; absent on an ordinary request. */
  merge: quoteMergeAskDtoSchema.nullish(),
  closeReason: z.string().nullish(),
});

/* ── Input ─────────────────────────────────────────────────────────────── */

export const CARTONS_RANGE = FLOW_TEXT.quoteRequestResponseSchemasText2(
  formatNumber(MAX_QUOTE_CARTONS),
);

export const DATE_PAST = FLOW_TEXT.quoteRequestResponseSchemasText3;

/** BE `@Min(1) @Max(1000000) int cartons`: a whole number of cartons, a suggestion only (14 BR-22). */
export const cartonsSchema = z
  .number({ error: FLOW_TEXT.quoteRequestResponseSchemasText4 })
  .int(FLOW_TEXT.quoteRequestResponseSchemasText5)
  .min(1, CARTONS_RANGE)
  .max(MAX_QUOTE_CARTONS, CARTONS_RANGE);

/**
 * BE `QuoteRequestRules.requireValid`: `yyyy-MM-dd`, not before today in Vietnam (today allowed).
 * "Today" is read when the value is checked, so a dialog left open past midnight checks the new day.
 */
export const desiredDeliveryDateSchema = localDate.refine((date) => date >= vnToday(), DATE_PAST);

/** One design's line, as "Thêm vào yêu cầu báo giá của dự án" on that design types it. */
export const quoteRequestInputSchema = z.object({
  cartons: cartonsSchema,
  desiredDeliveryDate: desiredDeliveryDateSchema.optional(),
  desiredDeliveryDates: z.array(desiredDeliveryDateSchema).optional(),
  desiredBatchCount: z.number().int().min(1).max(20).optional(),
});

export const PICK_ONE = FLOW_TEXT.quoteRequestResponseSchemasText6;
