import { z } from "zod";

import {
  PRINT_SAMPLE_ANSWERS,
  PRINT_SAMPLE_CONFIG,
  PRINT_SAMPLE_LABELS as L,
} from "@/constants/print-samples";
import { pageResponseSchema } from "@/lib/api/page-response";

const text = z.string().nullish();
const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullish()
    .transform((items) => items ?? []);

/** BE `MediaResponse`: `productionOrderLineId` null on a photo uploaded before answers per SKU ("Ảnh chung"). */
export const sampleMediaDtoSchema = z.object({
  id: z.string().min(1),
  fileName: text,
  contentType: text,
  sizeBytes: z.number().nullish(),
  video: z
    .boolean()
    .nullish()
    .transform((video) => video ?? false),
  uploadedAt: text,
  productionOrderLineId: text,
});

/**
 * BE `CustomerSampleSku` (D137). `answer` stays a string: an answer the FE does not know yet still reads as answered
 * rather than breaking the page (zod lenient on enums).
 */
export const sampleSkuDtoSchema = z.object({
  productionOrderLineId: z.string().min(1),
  sku: text,
  name: text,
  answer: text,
  note: text,
  answeredAt: text,
  media: list(sampleMediaDtoSchema),
});

/** BE `CustomerSampleRound`: `status` WAITING, APPROVED or REPRINT_REQUESTED (kept a string, as above). */
export const sampleRoundDtoSchema = z.object({
  id: z.string().min(1),
  roundNo: z.number().int(),
  openedAt: text,
  physicalSampleSentOn: text,
  result: text,
  customerNote: text,
  answeredAt: text,
  media: list(sampleMediaDtoSchema),
  status: z.string(),
  pendingSkuCount: z
    .number()
    .int()
    .nullish()
    .transform((count) => count ?? 0),
  skus: list(sampleSkuDtoSchema),
});

/** BE `CustomerProductionSample`: a production order and its rounds. Its `code` is internal and never shown. */
export const printSampleDtoSchema = z.object({
  productionOrderId: z.string().min(1),
  code: text,
  salesOrderId: text,
  // BE SampleResponse.salesOrderNumber (UX round 3, K12): the sales order's number, so a round says which order it
  // is for; null when the BE cannot read it, and the round then names no order.
  salesOrderNumber: text,
  status: z.string(),
  waitingRoundId: text,
  rounds: list(sampleRoundDtoSchema),
});

export const printSamplePageDtoSchema = pageResponseSchema(printSampleDtoSchema);
export const printSampleListDtoSchema = z.array(printSampleDtoSchema);

/** BE `LinkResponse`. */
export const sampleMediaLinkDtoSchema = z.object({ url: z.string().min(1), expiresAt: text });

const answerSchema = z
  .object({
    productionOrderLineId: z.string().min(1),
    answer: z.enum(PRINT_SAMPLE_ANSWERS),
    note: z
      .string()
      .trim()
      .max(PRINT_SAMPLE_CONFIG.noteMax, L.noteTooLong(PRINT_SAMPLE_CONFIG.noteMax)),
  })
  // BE SkuAnswer: the note is required with REPRINT_REQUESTED, ignored with APPROVED.
  .superRefine((value, ctx) => {
    if (value.answer === "REPRINT_REQUESTED" && value.note === "") {
      ctx.addIssue({ code: "custom", path: ["note"], message: L.noteRequired });
    }
  });

/** BE `AnswersRequest`: at least one answer, each SKU once (a SKU named twice is a 400). */
export const sampleAnswersInputSchema = z.object({
  answers: z
    .array(answerSchema)
    .min(1, L.chooseOne)
    .superRefine((answers, ctx) => {
      const lines = answers.map((answer) => answer.productionOrderLineId);
      if (new Set(lines).size !== lines.length)
        ctx.addIssue({ code: "custom", message: L.duplicateSku });
    }),
});
