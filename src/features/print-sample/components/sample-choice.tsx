import { Check } from "lucide-react";

import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cta } from "@/components/storefront/cta";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";

import { REPRINT_REASONS, hasReason } from "../answer-form";
import { useFreeSampleRounds } from "../queries";

import type { SampleAnswer } from "@/lib/print-samples";
import type { ReactNode } from "react";
import type { SampleAnswers } from "../use-sample-answers";

interface SampleChoiceProps {
  line: string;
  answers: SampleAnswers;
  orderId: string | null | undefined;
  onChoose: (answer: SampleAnswer) => void;
  /** What comes after the two buttons, or after the note: how it goes on from here. */
  children?: ReactNode;
}

/** The answer to one SKU: approve it, or have it printed again and say what is wrong with it. */
export function SampleChoice({ line, answers, orderId, onChoose, children }: SampleChoiceProps) {
  const chosen = answers.chosen[line];
  const again = chosen === "REPRINT_REQUESTED";
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          aria-pressed={chosen === "APPROVED"}
          className={cn(cta({ look: again ? "outline" : "solid" }), "cursor-pointer")}
          onClick={() => onChoose("APPROVED")}
        >
          {chosen === "APPROVED" ? <Check aria-hidden="true" className="size-4" /> : null}
          {L.approve}
        </button>
        <button
          type="button"
          aria-pressed={again}
          className={cn(
            cta({ look: "outline" }),
            "aria-pressed:bg-bg-muted hover:bg-bg-subtle cursor-pointer transition-colors",
          )}
          onClick={() => onChoose("REPRINT_REQUESTED")}
        >
          {again ? <Check aria-hidden="true" className="size-4" /> : null}
          {L.reprint}
        </button>
      </div>
      {again ? <ReprintNote line={line} answers={answers} orderId={orderId} /> : null}
      {children}
    </div>
  );
}

/** What has to be printed again: the usual faults as a start, the rest in the customer's own words. */
function ReprintNote({
  line,
  answers,
  orderId,
}: Pick<SampleChoiceProps, "line" | "answers" | "orderId">) {
  const free = useFreeSampleRounds(orderId, true);
  const id = `sample-note-${line}`;
  const note = answers.noteOf(line);
  const error = answers.noteError(line);
  return (
    <div className="mt-5">
      <Label htmlFor={id}>{L.noteLabel}</Label>
      <ul className="mt-2 flex flex-wrap gap-2">
        {REPRINT_REASONS.map((reason) => {
          const given = hasReason(note, reason);
          return (
            <li key={reason}>
              <button
                type="button"
                aria-pressed={given}
                className={cn(
                  "text-note min-h-11 cursor-pointer rounded-full border px-4 font-medium transition-colors",
                  given
                    ? "border-ink-primary bg-bg-muted"
                    : "border-border-strong hover:border-ink-primary",
                )}
                onClick={() => answers.give(line, reason)}
              >
                {reason}
              </button>
            </li>
          );
        })}
      </ul>
      <Textarea
        id={id}
        maxLength={PRINT_SAMPLE_CONFIG.noteMax}
        aria-invalid={error ? true : undefined}
        aria-describedby={cn(error && `${id}-error`, `${id}-hint`)}
        className="border-border-strong text-ink-primary focus-visible:border-ink-primary focus-visible:ring-ink-primary/25 mt-3"
        {...answers.noteField(line)}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-danger-ink text-note mt-1.5 font-medium">
          {error}
        </p>
      ) : null}
      <p id={`${id}-hint`} className="text-note text-ink-secondary mt-2 text-pretty">
        {free
          ? `Hợp đồng có ${free} lần in mẫu miễn phí, tính cả lần đầu. In lại do chúng tôi in sai không trừ lần nào.`
          : "In lại do chúng tôi in sai không trừ vào số lần in mẫu miễn phí."}
      </p>
    </div>
  );
}
