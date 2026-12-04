"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import {
  answerSummary,
  describePrintSampleError,
  hasPhotos,
  isStalePrintSampleError,
  useAnswerPrintSample,
  type SampleRound,
} from "@/lib/print-samples";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";

import {
  chosenAnswers,
  emptyDrafts,
  sampleAnswerFormSchema,
  toAnswersInput,
  type SampleAnswerForm,
} from "../answer-form";

import { SampleAnswerConfirm } from "./sample-answer-confirm";
import { SampleSkuBlock } from "./sample-sku-block";

interface SampleAnswerFormProps {
  round: SampleRound;
  /** The round waits for this customer's answers (its production order is SAMPLE_PENDING on it). */
  canAnswer: boolean;
  /** Photos of the round with no SKU (uploaded before answers per SKU). */
  generalCount: number;
}

/**
 * The SKUs of a round, each answered on its own (D137), all sent at once after a summary: "Duyệt: …, In lại: …". A SKU
 * left unanswered keeps waiting; one answered earlier (here or on the chat card) shows as done.
 */
export function SampleAnswerFormView({ round, canAnswer, generalCount }: SampleAnswerFormProps) {
  const answer = useAnswerPrintSample();
  const [confirming, setConfirming] = useState<SampleAnswerForm | null>(null);
  const { control, register, handleSubmit, reset, setValue, formState } = useForm<SampleAnswerForm>(
    {
      resolver: zodResolver(sampleAnswerFormSchema),
      defaultValues: emptyDrafts(round.skus),
    },
  );
  // A round read again (answered here or elsewhere) starts its drafts again from what still waits.
  useEffect(() => reset(emptyDrafts(round.skus)), [round, reset]);
  const drafts = useWatch({ control, name: "drafts" });
  const chosen = chosenAnswers(drafts);
  const anyChosen = Object.values(chosen).some(Boolean);
  const failure = answer.error && !isStalePrintSampleError(answer.error) ? answer.error : null;

  const send = (form: SampleAnswerForm) =>
    answer.mutate(
      { roundId: round.id, input: toAnswersInput(form) },
      { onSettled: () => setConfirming(null) },
    );

  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit(setConfirming)}>
      {round.skus.map((sku) => {
        const line = sku.productionOrderLineId;
        const noPhotos = !hasPhotos(sku, generalCount);
        return (
          <SampleSkuBlock
            key={line}
            roundId={round.id}
            sku={sku}
            answerable={canAnswer && !noPhotos}
            noPhotos={noPhotos}
            chosen={drafts[line]?.answer ?? ""}
            onChoose={(value) =>
              setValue(`drafts.${line}.answer`, value, { shouldValidate: formState.isSubmitted })
            }
            note={register(`drafts.${line}.note`)}
            noteError={formState.errors.drafts?.[line]?.note?.message}
          />
        );
      })}
      {failure ? (
        <Alert tone="danger" title={L.sendError}>
          {describePrintSampleError(failure)}
        </Alert>
      ) : null}
      {canAnswer ? (
        <div className="bg-bg-base/95 border-border-default sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t py-3">
          <p className="text-ink-secondary text-sm">{anyChosen ? null : L.chooseOne}</p>
          <Button
            type="submit"
            disabled={!anyChosen || answer.isPending}
            className="min-h-11 rounded-[var(--r-md)] px-5"
          >
            {answer.isPending ? L.submitting : L.submit}
          </Button>
        </div>
      ) : null}
      <SampleAnswerConfirm
        summary={answerSummary(round.skus, chosen)}
        open={confirming !== null}
        pending={answer.isPending}
        onCancel={() => setConfirming(null)}
        onConfirm={() => (confirming ? send(confirming) : undefined)}
      />
    </form>
  );
}
