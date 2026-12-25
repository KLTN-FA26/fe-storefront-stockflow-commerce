"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatMoney } from "@/lib/format/money";
import {
  canChoosePayable,
  payableChoiceInputSchema,
  payableSourceText,
  payableStandingText,
} from "@/lib/refunds/payables";
import { PAYABLE_CHOICES, type CustomerPayable, type PayableChoice } from "@/lib/refunds/schemas";

import type { ReactNode } from "react";

/** Asked once more before it is sent: money kept as a credit cannot be turned back into a refund on the portal. */
const ASK_AGAIN: Record<PayableChoice, string> = {
  REFUND: "Xác nhận chọn hoàn tiền?",
  CREDIT:
    "Xác nhận giữ làm khoản trừ? Muốn đổi lại thành hoàn tiền sau đó, Quý khách nhắn cho chúng tôi.",
};

const WAY: Record<PayableChoice, string> = {
  REFUND: "Hoàn tiền",
  CREDIT: "Giữ làm khoản trừ",
};

function Refused({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-danger-ink">
      {error}
    </p>
  ) : null;
}

/** What the amount is for, as a customer would say it: they paid for goods of an order that was called off. */
const payableWords = (payable: CustomerPayable) =>
  payable.sourceKind === "ORDER_CANCELLED"
    ? "Tiền đã trả cho đơn đã hủy"
    : payableSourceText(payable);

/** The two ways to have the money, side by side where there is room, each with what follows from it. */
function ChoiceForm({
  payable,
  creditable,
  account,
  pending,
  error,
  onChoose,
}: {
  payable: CustomerPayable;
  /** What would be kept as a credit, in words of money; null where it is all of the one amount on the sheet. */
  creditable: string | null;
  /** Where a refund goes to. */
  account: ReactNode;
  pending: boolean;
  error: string | null;
  onChoose: (choice: PayableChoice) => void;
}) {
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

  return (
    <form
      className="mt-3 space-y-3"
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
            aria-label="Quý khách muốn nhận số tiền này thế nào?"
            className="gap-3 @[36rem]:grid-cols-2"
            disabled={pending}
          >
            {PAYABLE_CHOICES.map((option) => {
              const id = `payable-${payable.payableId}-${option}`;
              return (
                <div
                  key={option}
                  className="border-border-strong has-[[data-state=checked]]:border-ink-primary relative flex items-start gap-3 rounded-[var(--r-sm)] border p-4"
                >
                  <RadioGroupItem id={id} value={option} className="mt-1" />
                  <div className="min-w-0">
                    {/* The whole field is its label, but for the link that may stand in it. */}
                    <label
                      htmlFor={id}
                      className="text-support block cursor-pointer font-semibold after:absolute after:inset-0"
                    >
                      {WAY[option]}
                    </label>
                    <p className="text-ink-secondary text-pretty">
                      {option === "REFUND"
                        ? account
                        : `${creditable ? `Giữ ${creditable} để trừ` : "Trừ"} vào đợt thanh toán của đơn khác. Khoản trừ không hết hạn.`}
                    </p>
                  </div>
                </div>
              );
            })}
          </RadioGroup>
        )}
      />
      {confirming && picked ? <p role="status">{ASK_AGAIN[picked]}</p> : null}
      <Refused error={error} />
      {picked ? (
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Đang gửi…" : "Xác nhận lựa chọn"}
          </Button>
          {confirming ? (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              Chọn lại
            </Button>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}

/**
 * One amount the shop owes the customer, and how they want it (15 §4.5 steps 15 to 16a; TT-11): paid back, or kept as a
 * credit for another order. Asks for nothing by itself: the place that shows it sends the choice (`onChoose`).
 */
export function PayableChoice({
  payable,
  currency,
  creditable,
  alone = false,
  account,
  pending,
  error,
  onChoose,
}: {
  payable: CustomerPayable;
  currency: string;
  /** What would be kept as a credit (TT-19: at most what the order still has to refund). */
  creditable: number;
  /** The one amount of the order: the sum above it is this one, and what it is for is the page's own subject. */
  alone?: boolean;
  /** Where a refund goes to. */
  account: ReactNode;
  pending: boolean;
  error: string | null;
  onChoose: (choice: PayableChoice) => void;
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  const open = canChoosePayable(payable);
  // While the choice is open, the customer's own is the one marked; who else recorded it is still said.
  const marked = open && payable.choice === "REFUND" && payable.choiceSource !== "SALES";
  return (
    <div className="border-border-default text-note @container border-t py-4">
      {alone && open ? (
        <h3 className="text-support font-semibold">Quý khách muốn nhận lại tiền thế nào?</h3>
      ) : (
        <p className="text-support flex flex-wrap gap-x-4 font-semibold tabular-nums">
          <span>{payableWords(payable)}</span>
          <span>{money(payable.amount)}</span>
        </p>
      )}
      {marked ? null : <p className="text-ink-secondary">{payableStandingText(payable, money)}</p>}
      {open ? (
        <ChoiceForm
          payable={payable}
          creditable={alone ? null : money(creditable)}
          account={account}
          pending={pending}
          error={error}
          onChoose={onChoose}
        />
      ) : (
        <Refused error={error} />
      )}
    </div>
  );
}
