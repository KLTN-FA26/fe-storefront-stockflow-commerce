import { z } from "zod";

import {
  PRINT_SAMPLE_ANSWERS,
  PRINT_SAMPLE_CONFIG,
  PRINT_SAMPLE_LABELS as L,
} from "@/constants/print-samples";
import type { SampleAnswer, SampleAnswersInput, SampleSku } from "@/lib/print-samples";

/** One SKU's draft on the page: no answer yet (""), or one of the two, with the note a reprint needs. */
const draftSchema = z
  .object({
    answer: z.union([z.enum(PRINT_SAMPLE_ANSWERS), z.literal("")]),
    note: z.string().max(PRINT_SAMPLE_CONFIG.noteMax, L.noteTooLong(PRINT_SAMPLE_CONFIG.noteMax)),
  })
  // BE SkuAnswer (D137): REPRINT_REQUESTED needs a note saying what to change.
  .superRefine((draft, ctx) => {
    if (draft.answer === "REPRINT_REQUESTED" && draft.note.trim() === "") {
      ctx.addIssue({ code: "custom", path: ["note"], message: L.noteRequired });
    }
  });

/** The page's form: a draft per waiting SKU, keyed by `productionOrderLineId`. */
export const sampleAnswerFormSchema = z.object({ drafts: z.record(z.string(), draftSchema) });

export type SampleAnswerForm = z.infer<typeof sampleAnswerFormSchema>;
export type SampleDraft = SampleAnswerForm["drafts"][string];

/** Every waiting SKU starts with no answer. */
export function emptyDrafts(skus: readonly SampleSku[]): SampleAnswerForm {
  return {
    drafts: Object.fromEntries(
      skus
        .filter((sku) => !sku.answer)
        .map((sku) => [sku.productionOrderLineId, { answer: "", note: "" }]),
    ),
  };
}

/** The answers chosen, for the summary: SKU → answer. */
export function chosenAnswers(
  drafts: Readonly<Record<string, SampleDraft | undefined>>,
): Record<string, SampleAnswer | undefined> {
  return Object.fromEntries(
    Object.entries(drafts).map(([line, draft]) => [line, draft?.answer || undefined]),
  );
}

/** What is sent: only the SKUs answered this time, each once; a note only with a reprint. */
export function toAnswersInput(form: SampleAnswerForm): SampleAnswersInput {
  return {
    answers: Object.entries(form.drafts).flatMap(([productionOrderLineId, draft]) =>
      draft.answer === ""
        ? []
        : [
            {
              productionOrderLineId,
              answer: draft.answer,
              note: draft.answer === "REPRINT_REQUESTED" ? draft.note.trim() : "",
            },
          ],
    ),
  };
}
