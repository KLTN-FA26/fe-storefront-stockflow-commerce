import { z } from "zod";

import {
  PRINT_SAMPLE_ANSWERS,
  PRINT_SAMPLE_CONFIG,
  PRINT_SAMPLE_LABELS as L,
} from "@/constants/print-samples";
import {
  isSkuWaiting,
  type SampleAnswer,
  type SampleAnswersInput,
  type SampleSku,
} from "@/lib/print-samples";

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
export type ChosenAnswers = Record<string, SampleAnswer | undefined>;

/** Every waiting SKU starts with no answer. */
export function emptyDrafts(skus: readonly SampleSku[]): SampleAnswerForm {
  return {
    drafts: Object.fromEntries(
      skus.filter(isSkuWaiting).map((sku) => [sku.productionOrderLineId, { answer: "", note: "" }]),
    ),
  };
}

/** The answers chosen, for the summary: SKU → answer. */
export function chosenAnswers(
  drafts: Readonly<Record<string, SampleDraft | undefined>>,
): ChosenAnswers {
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

/** The SKU to judge next: the first one still without an answer after `from`, around the end; null when none is left. */
export function nextToJudge(
  skus: readonly SampleSku[],
  chosen: Readonly<ChosenAnswers>,
  from?: string,
): string | null {
  const start = skus.findIndex((sku) => sku.productionOrderLineId === from) + 1;
  const open = [...skus.slice(start), ...skus.slice(0, start)].find(
    (sku) =>
      isSkuWaiting(sku) && sku.productionOrderLineId !== from && !chosen[sku.productionOrderLineId],
  );
  return open?.productionOrderLineId ?? null;
}

/** What is most often wrong with a print. Each one starts a line of the note; the customer says the rest. */
export const REPRINT_REASONS = [
  "Màu chưa đúng",
  "Hình bị lệch",
  "Nhòe hoặc mờ",
  "Chữ khó đọc",
  "Khác thiết kế",
] as const;

const startsWith = (reason: string) => (line: string) => line.trimStart().startsWith(reason);

export const hasReason = (note: string, reason: string): boolean =>
  note.split("\n").some(startsWith(reason));

/** Puts a reason on a line of its own, or takes it back while nothing has been written after it. */
export function toggleReason(note: string, reason: string): string {
  const lines = note.split("\n");
  if (!lines.some(startsWith(reason))) {
    return [note.trimEnd(), `${reason}: `].filter(Boolean).join("\n");
  }
  return lines.filter((line) => line.trim().replace(/:$/, "").trimEnd() !== reason).join("\n");
}
