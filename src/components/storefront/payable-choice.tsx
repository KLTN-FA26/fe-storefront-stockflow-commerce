"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatMoney } from "@/lib/format/money";
import {
  PAYABLE_TEXT as T,
  canChoosePayable,
  payableChoiceInputSchema,
  payableChoiceOption,
  payableSourceText,
  payableStandingText,
} from "@/lib/refunds/payables";
import { PAYABLE_CHOICES, type CustomerPayable, type PayableChoice } from "@/lib/refunds/schemas";

/**
 * Một số tiền bên bán phải trả khách và lựa chọn của khách (15 §4.5 bước 15–16a; TT-11): hoàn tiền hay giữ làm khoản
 * trừ. Chọn xong bấm "Xác nhận lựa chọn" hỏi lại một lần rồi mới gửi — giữ làm khoản trừ không tự đổi lại được trên cổng.
 * Dùng ở thẻ Hoàn tiền của đơn và thẻ "Giao thiếu". Không tự gọi API — `onChoose` do nơi dùng nối.
 */
export function PayableChoice({
  payable,
  currency,
  creditable,
  pending,
  error,
  onChoose,
}: {
  payable: CustomerPayable;
  currency: string;
  /** Số sẽ giữ làm khoản trừ nếu chọn (TT-19: tối đa phần đơn còn phải hoàn). */
  creditable: number;
  pending: boolean;
  error: string | null;
  onChoose: (choice: PayableChoice) => void;
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  const current =
    payable.choice === "REFUND" || payable.choice === "CREDIT" ? payable.choice : null;
  const [confirming, setConfirming] = useState(false);
  const form = useForm<{ choice: PayableChoice | "" }, unknown, { choice: PayableChoice }>({
    resolver: zodResolver(payableChoiceInputSchema(current)),
    defaultValues: { choice: current ?? "" },
  });
  const choice = useWatch({ control: form.control, name: "choice" });
  const picked = choice !== "" && choice !== current ? choice : null;
  const submit = form.handleSubmit((values) => onChoose(values.choice));
  const choosable = canChoosePayable(payable);

  return (
    <div className="border-border-default space-y-3 rounded-[var(--r-md)] border p-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-ink-primary font-medium">{payableSourceText(payable)}</p>
        <p className="text-ink-primary shrink-0 font-semibold tabular-nums">
          {money(payable.amount)}
        </p>
      </div>
      <p className="text-ink-secondary">{payableStandingText(payable, money)}</p>
      {choosable ? (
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
                {PAYABLE_CHOICES.map((option) => {
                  const id = `payable-${payable.payableId}-${option}`;
                  const text = payableChoiceOption(option, money(creditable));
                  return (
                    <Label
                      key={option}
                      htmlFor={id}
                      className="border-border-default has-[[data-state=checked]]:border-accent flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--r-md)] border p-3 text-sm font-normal"
                    >
                      <RadioGroupItem id={id} value={option} className="mt-0.5" />
                      <span className="min-w-0 space-y-0.5">
                        <span className="text-ink-primary block font-medium">{text.label}</span>
                        <span className="text-ink-secondary block text-xs">{text.consequence}</span>
                      </span>
                    </Label>
                  );
                })}
              </RadioGroup>
            )}
          />
          {confirming && picked ? (
            <p role="status" className="text-ink-primary">
              {T.confirmAsk[picked]}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-danger-ink">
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
      ) : error ? (
        <p role="alert" className="text-danger-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}
