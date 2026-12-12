"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  SHORTFALL_CHOICE_CONSEQUENCE,
  SHORTFALL_TEXT as T,
  shortfallChoiceInputSchema,
  shortfallChoiceLabel,
  type CustomerShortfallCard,
  type ShortfallChoice,
} from "@/lib/domain/shortfall-card";

/**
 * Chọn hướng trên thẻ "Giao thiếu N thùng" (17 §4.16 bước 72): mỗi hướng còn làm được một lựa chọn kèm hệ quả; bấm
 * "Xác nhận lựa chọn" hỏi lại một lần (lựa chọn là bằng chứng khách đồng ý) rồi mới gửi. Hướng không còn làm được
 * (giao bù kèm đợt sau khi đợt sau đã release) không hiện.
 */
export function ShortfallChoiceForm({
  card,
  pending,
  error,
  onChoose,
}: {
  card: Pick<CustomerShortfallCard, "cardId" | "options">;
  pending: boolean;
  error: string | null;
  onChoose: (choice: ShortfallChoice) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const form = useForm<{ choice: ShortfallChoice | "" }, unknown, { choice: ShortfallChoice }>({
    resolver: zodResolver(shortfallChoiceInputSchema(card)),
    defaultValues: { choice: "" },
  });
  const choice = useWatch({ control: form.control, name: "choice" });
  const available = card.options.filter((option) => option.available);
  const picked = available.find((option) => option.choice === choice);
  const submit = form.handleSubmit((values) => onChoose(values.choice));
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (confirming) void submit();
        else if (picked) setConfirming(true);
      }}
    >
      <Controller
        control={form.control}
        name="choice"
        render={({ field }) => (
          <RadioGroup
            value={field.value}
            onValueChange={(next) => {
              field.onChange(next);
              setConfirming(false);
            }}
            aria-label={T.chooseLabel}
            className="gap-2"
            disabled={pending}
          >
            {available.map((option) => {
              const id = `shortfall-${card.cardId}-${option.choice}`;
              return (
                <Label
                  key={option.choice}
                  htmlFor={id}
                  className="border-border-default has-[[data-state=checked]]:border-accent flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--r-md)] border p-3 text-sm font-normal"
                >
                  <RadioGroupItem id={id} value={option.choice} className="mt-0.5" />
                  <span className="min-w-0 space-y-0.5">
                    <span className="text-ink-primary block font-medium">
                      {shortfallChoiceLabel(option.choice, option.targetBatchSeq)}
                    </span>
                    <span className="text-ink-secondary block text-xs">
                      {SHORTFALL_CHOICE_CONSEQUENCE[option.choice]}
                    </span>
                  </span>
                </Label>
              );
            })}
          </RadioGroup>
        )}
      />
      {confirming && picked ? (
        <p role="status" className="text-ink-primary text-sm">
          {T.confirmAsk(shortfallChoiceLabel(picked.choice, picked.targetBatchSeq))}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger-ink text-sm">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {confirming ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => setConfirming(false)}
          >
            {T.back}
          </Button>
        ) : null}
        <Button type="submit" className="min-h-11" disabled={!picked || pending}>
          {T.confirm}
        </Button>
      </div>
    </form>
  );
}
