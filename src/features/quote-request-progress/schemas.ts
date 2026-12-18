import { z } from "zod";

import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

// BE QuoteRequestProgressResponse.Customer (order module, origin/develop d42c808a0), the answer of
// GET /design-project-quote-requests/mine/{requestId}/progress. Jackson runs `non_null`: a null field
// is absent, so every nullable field is `.nullish()`; `overdue` is a primitive boolean, always sent.
// The customer's version names no person and carries no cost, floor or margin.

export const QUOTE_REQUEST_PROGRESS_STEP_KEYS = [
  "SALES_REVIEW",
  "TECHNICAL_REVIEW",
  "PREPARING_QUOTE",
  "SENT",
  "CUSTOMER_ANSWER",
] as const;

/** QuoteRequestProgress.State; SKIPPED is staff-only today, kept so a BE change does not break the parse. */
export const QUOTE_REQUEST_PROGRESS_STATES = ["DONE", "CURRENT", "TODO", "SKIPPED"] as const;

/**
 * BE HolderRole CUSTOMER on a progress step: the step waits on the customer (a design back with them,
 * the quote sent to them). Who holds a step, shown as words; it decides no access.
 */
export const HOLDER_CUSTOMER = "CUSTOMER";

/**
 * The customer's holders: Sales, the coordinator, or the customer. ACCOUNTANT (costing, HOP-DONG-API 18/12 §7) is
 * staff-only - the BE says it never sends it to the customer - and is listed so a change would still parse; no
 * label names a role, so it reads as the step's own words.
 */
export const QUOTE_REQUEST_PROGRESS_HOLDERS = [
  "SALES",
  "PRODUCTION_COORDINATOR",
  "ACCOUNTANT",
  HOLDER_CUSTOMER,
] as const;

/**
 * On PREPARING_QUOTE while CURRENT (HOP-DONG-API 18/12 §7): CONFIRMING (Sales confirm the request), PRICING
 * (routing and costing), then DRAFTING (Sales write the quote).
 */
export const QUOTE_REQUEST_PROGRESS_PHASES = ["CONFIRMING", "PRICING", "DRAFTING"] as const;

export const QUOTE_REQUEST_PROGRESS_OUTCOMES = ["ACCEPTED", "CHANGES_REQUESTED"] as const;

export const quoteRequestIdSchema = beId();
export const isValidQuoteRequestId = (id: string) => quoteRequestIdSchema.safeParse(id).success;

export const quoteRequestProgressStepDtoSchema = z.object({
  key: tolerantEnum(QUOTE_REQUEST_PROGRESS_STEP_KEYS),
  state: tolerantEnum(QUOTE_REQUEST_PROGRESS_STATES),
  holder: z.object({ role: tolerantEnum(QUOTE_REQUEST_PROGRESS_HOLDERS) }).nullish(),
  phase: tolerantEnum(QUOTE_REQUEST_PROGRESS_PHASES).nullish(),
  /** Instant; only on a CURRENT step. */
  since: z.string().nullish(),
  overdue: z.boolean().default(false),
  /** Designs past this step and on the request: the design steps and the pricing of PREPARING_QUOTE. */
  done: z.number().int().nullish(),
  total: z.number().int().nullish(),
  outcome: tolerantEnum(QUOTE_REQUEST_PROGRESS_OUTCOMES).nullish(),
});

export const quoteRequestProgressDtoSchema = z.object({
  requestId: z.string(),
  /** OPEN or CLOSED. */
  requestStatus: z.string(),
  /** The quote, once the customer has been sent it; absent before. */
  quoteId: z.string().nullish(),
  quoteNumber: z.string().nullish(),
  quoteStatus: z.string().nullish(),
  steps: z.array(quoteRequestProgressStepDtoSchema),
});
