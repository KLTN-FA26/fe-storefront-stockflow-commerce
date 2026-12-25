"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/format/number";

import { FieldError } from "../../shared/field-error";
import { describeCreditRequestError, useSubmitCreditRequest } from "../mutations";
import { creditRequestFormSchema } from "../schemas";

import type { CreditRequest, CreditRequestFormValues, CreditRequestInput } from "../schemas";
import type { FocusEvent, ReactNode } from "react";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** The form, mounted only while the dialog is open: each opening starts empty. */
function RequestForm({
  onDone,
  onClose,
}: {
  onDone: (created: CreditRequest) => void;
  onClose: () => void;
}) {
  const submit = useSubmitCreditRequest();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CreditRequestFormValues, unknown, CreditRequestInput>({
    resolver: zodResolver(creditRequestFormSchema),
    defaultValues: { requestedLimit: "", requestedTermDays: "30", reason: "" },
  });
  const send = handleSubmit((input) => submit.mutate(input, { onSuccess: onDone }));
  const field = (id: string, error?: string) => ({
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  });

  return (
    <form onSubmit={send} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Đề nghị cấp hạn mức</DialogTitle>
        <DialogDescription>
          Chúng tôi xem xét và báo cho Quý khách khi có kết quả. Giấy tờ có thể bổ sung sau khi gửi.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <Field id="credit-limit" label="Hạn mức đề nghị (₫)" error={errors.requestedLimit?.message}>
          <Input
            {...field("credit-limit", errors.requestedLimit?.message)}
            inputMode="numeric"
            className="tabular-nums"
            {...register("requestedLimit", {
              // Its zeros are counted by eye: once typed, the sum stands in groups of three.
              onBlur: (event: FocusEvent<HTMLInputElement>) => {
                const sum = creditRequestFormSchema.shape.requestedLimit.safeParse(
                  event.target.value,
                );
                if (sum.success) setValue("requestedLimit", formatNumber(sum.data));
              },
            })}
          />
        </Field>
        <Field
          id="credit-term"
          label="Trả sau khi giao (ngày)"
          error={errors.requestedTermDays?.message}
        >
          <Input
            {...field("credit-term", errors.requestedTermDays?.message)}
            inputMode="numeric"
            className="tabular-nums"
            {...register("requestedTermDays")}
          />
        </Field>
      </div>
      <Field id="credit-reason" label="Lý do (không bắt buộc)" error={errors.reason?.message}>
        <Textarea
          {...field("credit-reason", errors.reason?.message)}
          rows={3}
          {...register("reason")}
        />
      </Field>
      <FieldError message={submit.error ? describeCreditRequestError(submit.error) : undefined} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={submit.isPending} onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending ? "Đang gửi…" : "Gửi đề nghị"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CreditRequestDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (created: CreditRequest) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {open ? <RequestForm onDone={onDone} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
