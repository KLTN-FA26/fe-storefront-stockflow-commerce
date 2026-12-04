import { z } from "zod";

import { beId, isoDate } from "@/lib/validation/primitives";

import { instantSchema } from "./contract-document-schemas";
import {
  windowChangeReasonSchema,
  deliveryWindowChangeDtoSchema,
  deliveryBatchStateSchema,
} from "./contract-response-schema";

/**
 * One batch of the customer's schedule (HOP-DONG-API-2 BS2, `CustomerBatchView`). The customer's copy
 * carries no `heldCartons` (QUYET-DINH C5: the cartons the warehouse holds are internal stock data) and
 * no handover payment block: neither is read here, and anything else the BE adds is dropped.
 */
export const deliveryBatchViewDtoSchema = z.object({
  /** What an installment's `deliveryBatchId` names (BS3). Absent on an older BE. */
  batchId: beId().nullish(),
  seq: z.number().int().positive(),
  state: deliveryBatchStateSchema.nullish(),
  /** Its window passed with the batch still to deliver. */
  late: z.boolean().nullish(),
  /** When the batch was delivered in full; absent until then. */
  deliveredAt: instantSchema.nullish(),
  /** The window the signed contract names: never changes (14 BR-14). */
  contractWindowStart: isoDate.nullish(),
  contractWindowEnd: isoDate.nullish(),
  /** The window in force: the latest move of the batch, else the contract's. */
  windowStart: isoDate.nullish(),
  windowEnd: isoDate.nullish(),
  windowChanges: z
    .array(deliveryWindowChangeDtoSchema)
    .nullish()
    .transform((changes) => changes ?? []),
});

export const deliveryScheduleDtoSchema = z.object({
  orderId: beId(),
  batches: z
    .array(deliveryBatchViewDtoSchema)
    .nullish()
    .transform((batches) => batches ?? []),
});

export type WindowChangeReason = z.infer<typeof windowChangeReasonSchema>;

export type DeliveryBatchState = z.infer<typeof deliveryBatchStateSchema>;

export type DeliveryBatchView = z.infer<typeof deliveryBatchViewDtoSchema>;

export type DeliverySchedule = z.infer<typeof deliveryScheduleDtoSchema>;
