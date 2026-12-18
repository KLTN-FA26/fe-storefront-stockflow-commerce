import { z } from "zod";

import { tolerantEnum } from "@/lib/validation/tolerant-enum";

// BE OrderProgressService.CustomerProgress (fulfillment module, origin/develop d42c808a0), the answer of
// GET /fulfillment/orders/me/{orderId}/progress: the order's delivery batches, each in five stages, with
// no holder, reason or money. Jackson `non_null`: nullable fields are absent; `seq`, `late` and
// `yourTurn` are primitives, always sent.

export const ORDER_PROGRESS_STAGE_KEYS = [
  "CONTRACT",
  "PAYMENT",
  "PREPARING",
  "SHIPPING",
  "DELIVERED",
] as const;

export const ORDER_PROGRESS_STAGE_STATES = ["DONE", "CURRENT", "TODO", "SKIPPED"] as const;

export const orderProgressStageDtoSchema = z.object({
  key: tolerantEnum(ORDER_PROGRESS_STAGE_KEYS),
  state: tolerantEnum(ORDER_PROGRESS_STAGE_STATES),
  /** Instant: when the stage was reached. */
  at: z.string().nullish(),
  /** LocalDate: when it is expected. */
  expectedAt: z.string().nullish(),
  /** The stage waits for the customer: a contract to sign, money to pay, a day to name. */
  yourTurn: z.boolean().default(false),
});

export const orderProgressBatchDtoSchema = z.object({
  /** Absent with `seq` 0: an order without delivery batches is one batch, the whole order. */
  batchId: z.string().nullish(),
  seq: z.number().int(),
  windowStart: z.string().nullish(),
  windowEnd: z.string().nullish(),
  late: z.boolean().default(false),
  stages: z.array(orderProgressStageDtoSchema),
});

export const orderProgressDtoSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  batches: z.array(orderProgressBatchDtoSchema),
});

export type OrderProgress = z.infer<typeof orderProgressDtoSchema>;
export type OrderProgressBatch = z.infer<typeof orderProgressBatchDtoSchema>;
export type OrderProgressStage = z.infer<typeof orderProgressStageDtoSchema>;
