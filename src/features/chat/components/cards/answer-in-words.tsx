"use client";

import { Button } from "@/components/ui/button";

import { useActionLook } from "./next-ask";

/** Quotes the paper over the customer's next words, written for them when a way was chosen. */
export type AnswerPaper = (words?: string) => void;

/** The answer to a paper that has no form, in the customer's own words; beside ways to choose from it is the quiet one. */
export function AnswerInWords({
  messageId,
  besideWays = false,
  onAnswer,
}: {
  messageId: string;
  besideWays?: boolean;
  onAnswer: AnswerPaper;
}) {
  const look = useActionLook(messageId);
  return (
    <Button type="button" variant={besideWays ? "link" : look} onClick={() => onAnswer()}>
      {besideWays ? "Viết câu trả lời khác" : "Trả lời"}
    </Button>
  );
}
