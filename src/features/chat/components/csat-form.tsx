"use client";

import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Star } from "lucide-react";
import type { z } from "zod";

import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { CHAT_COMMENT_MAX, rateInputSchema } from "../schemas";

type RateForm = z.input<typeof rateInputSchema>;

interface CsatFormProps {
  /** Distinguishes the form's ids when two are on screen. */
  idPrefix: string;
  pending: boolean;
  error: string | null;
  onRate: (values: { score: number; comment?: string | undefined }) => void;
}

/**
 * 1–5 stars and an optional comment (C11, or a CSAT_SURVEY card's RATE). The stars are all that is asked; the rest shows
 * once one is chosen.
 */
export function CsatForm({ idPrefix, pending, error, onRate }: CsatFormProps) {
  const { control, register, handleSubmit } = useForm<RateForm>({
    resolver: zodResolver(rateInputSchema),
    defaultValues: { score: 0, comment: "" },
  });
  const rated = useWatch({ control, name: "score" }) > 0;
  const submit = handleSubmit((values) => {
    const comment = values.comment?.trim();
    onRate({ score: values.score, ...(comment ? { comment } : {}) });
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <Controller
        control={control}
        name="score"
        render={({ field }) => (
          <div role="radiogroup" aria-label="Số sao đánh giá" className="-ml-1.5 flex gap-1">
            {[1, 2, 3, 4, 5].map((score) => (
              <label
                key={score}
                className="focus-within:has-[:focus-visible]:outline-ring relative flex size-11 cursor-pointer items-center justify-center rounded-[var(--r-sm)] focus-within:has-[:focus-visible]:outline-2"
              >
                <input
                  type="radio"
                  name={`${idPrefix}-score`}
                  value={score}
                  checked={field.value === score}
                  onChange={() => field.onChange(score)}
                  aria-label={`${score} sao`}
                  className="sr-only"
                />
                <Star
                  aria-hidden
                  className={cn(
                    "size-8 transition-transform hover:scale-110 motion-reduce:transition-none",
                    score <= field.value ? "fill-warning text-warning" : "text-ink-tertiary",
                  )}
                />
              </label>
            ))}
          </div>
        )}
      />
      {rated ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-comment`} className="text-note font-medium">
            Nhận xét, nếu có
          </Label>
          <Textarea
            id={`${idPrefix}-comment`}
            rows={1}
            maxLength={CHAT_COMMENT_MAX}
            {...register("comment")}
          />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-note text-danger-ink">
          {error}
        </p>
      ) : null}
      {rated ? (
        <Button type="submit" disabled={pending}>
          {pending ? "Đang gửi" : "Gửi đánh giá"}
        </Button>
      ) : null}
    </form>
  );
}
