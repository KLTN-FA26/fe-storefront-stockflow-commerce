import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  describePrintSampleError,
  isStalePrintSampleError,
  useAnswerPrintSample,
  type SampleAnswer,
  type SampleRound,
} from "@/lib/print-samples";

import {
  chosenAnswers,
  emptyDrafts,
  sampleAnswerFormSchema,
  toAnswersInput,
  toggleReason,
  type SampleAnswerForm,
} from "./answer-form";

/**
 * The customer's answers to a round while they are being given: each SKU on its own (D137), all sent at once after being
 * read back. A SKU left unanswered keeps waiting; one answered earlier, here or on the chat card, is not in the form.
 */
export function useSampleAnswers(round: SampleRound, onRefused: (line: string) => void) {
  const answer = useAnswerPrintSample();
  const [asked, setAsked] = useState<SampleAnswerForm | null>(null);
  const { control, register, handleSubmit, reset, setValue, getValues, setFocus, formState } =
    useForm<SampleAnswerForm>({
      resolver: zodResolver(sampleAnswerFormSchema),
      defaultValues: emptyDrafts(round.skus),
    });
  // A round read again (answered here or elsewhere) starts its drafts again from what still waits.
  useEffect(() => reset(emptyDrafts(round.skus)), [round, reset]);
  const drafts = useWatch({ control, name: "drafts" });

  /** Reads the answers back before they go; a note that is missing brings its SKU up instead. */
  const ask = () =>
    void handleSubmit(setAsked, (errors) => {
      const line = Object.keys(errors.drafts ?? {})[0];
      if (line) onRefused(line);
    })();

  return {
    chosen: chosenAnswers(drafts),
    noteOf: (line: string) => drafts[line]?.note ?? "",
    noteField: (line: string) => register(`drafts.${line}.note`),
    noteError: (line: string) => formState.errors.drafts?.[line]?.note?.message,
    choose: (line: string, value: SampleAnswer | "") =>
      setValue(`drafts.${line}.answer`, value, { shouldValidate: formState.isSubmitted }),
    /** A reason starts a line of the note, where the customer goes on writing. */
    give: (line: string, reason: string) => {
      const field = `drafts.${line}.note` as const;
      setValue(field, toggleReason(getValues(field), reason), {
        shouldValidate: formState.isSubmitted,
      });
      setFocus(field);
    },
    ask,
    asked,
    leave: () => setAsked(null),
    send: () => {
      if (!asked) return;
      answer.mutate(
        { roundId: round.id, input: toAnswersInput(asked) },
        { onSettled: () => setAsked(null) },
      );
    },
    sending: answer.isPending,
    /** Why the last answers did not go; one that came too late says so by itself and the round is read again. */
    refusal:
      answer.error && !isStalePrintSampleError(answer.error)
        ? describePrintSampleError(answer.error)
        : null,
  };
}

export type SampleAnswers = ReturnType<typeof useSampleAnswers>;
