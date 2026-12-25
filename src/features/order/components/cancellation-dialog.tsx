"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Notice } from "@/components/storefront/desk/notice";
import { GoodsLine } from "@/components/storefront/desk/paper";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

import { formatNumber } from "@/lib/format/number";

import { CUSTOMER_REASON_OPTIONS, requestReason } from "../labels";
import { orderLineName } from "../selectors";
import { CANCELLATION_NOTE_MAX, cancellationFormSchema } from "../schemas";

import type { z } from "zod";
import type { Order } from "../types";

export type CancellationFormValues = z.output<typeof cancellationFormSchema>;
/** No reason stands chosen: the customer gives one, or is asked for it. */
const BLANK = { note: "" };

const COPY = {
  // The BE cancels at once before release to production or the warehouse (kltn-docs 17 §4.5)…
  cancel: {
    title: "Hủy đơn hàng?",
    description: "Đơn hàng sẽ bị hủy và không thể khôi phục.",
    confirm: "Xác nhận hủy",
    pending: "Đang hủy…",
  },
  // …and after that Sales decide (kltn-docs 17 §2, §4.4); the explanation depends on the order (requestReason).
  request: {
    title: "Gửi yêu cầu hủy đơn",
    confirm: "Gửi yêu cầu hủy",
    pending: "Đang gửi…",
  },
} as const;

interface CancellationDialogProps {
  mode: "cancel" | "request" | null;
  order: Pick<Order, "orderNumber" | "lines" | "status" | "holdReasonPublic">;
  /** The money we have for it, in words; null when none came. */
  received: string | null;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  /** Why the last attempt failed, kept in the dialog so the customer can fix it and retry. */
  error: string | undefined;
  onSubmit: (values: CancellationFormValues) => void;
}

/** Reason + note for a cancellation, whether the BE will cancel at once or open a request. */
export function CancellationDialog({
  mode,
  order,
  received,
  onOpenChange,
  pending,
  error,
  onSubmit,
}: CancellationDialogProps) {
  const copy = COPY[mode ?? "cancel"];
  const description =
    mode === "request"
      ? requestReason(order.status, order.holdReasonPublic).dialog
      : COPY.cancel.description;
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CancellationFormValues>({
    resolver: zodResolver(cancellationFormSchema),
    defaultValues: BLANK,
  });
  const [first, ...others] = order.lines;
  const reasonCode = useWatch({ control, name: "reasonCode" });

  useEffect(() => {
    if (mode) reset(BLANK);
  }, [mode, reset]);

  return (
    <Dialog open={mode !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <GoodsLine
            said={[first?.designName, first?.productName, first?.variantName, first?.sku]}
            src={first?.previewUrl}
            name={(first && orderLineName(first)) ?? first?.sku ?? "Hàng của đơn"}
            className="items-center"
          >
            <p className="text-ink-secondary tabular-nums">
              {others.length > 0 ? `và ${formatNumber(others.length)} mặt hàng khác · ` : ""}Đơn{" "}
              {order.orderNumber}
            </p>
          </GoodsLine>
          {received ? (
            <p className="text-note text-pretty tabular-nums">
              Chúng tôi đã nhận {received} của đơn này. Quý khách nhắn cho chúng tôi về khoản đó.
            </p>
          ) : null}
          <Controller
            control={control}
            name="reasonCode"
            render={({ field }) => (
              <div>
                <RadioGroup
                  ref={field.ref}
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  aria-label="Lý do hủy"
                  aria-invalid={errors.reasonCode ? true : undefined}
                  aria-describedby={errors.reasonCode ? "cancel-reason-error" : undefined}
                  className="border-border-default gap-0 border-y py-1"
                >
                  {CUSTOMER_REASON_OPTIONS.map((option) => (
                    <Label
                      key={option.value}
                      htmlFor={`cancel-reason-${option.value}`}
                      className="flex min-h-11 cursor-pointer items-center gap-3"
                    >
                      <RadioGroupItem id={`cancel-reason-${option.value}`} value={option.value} />
                      {option.label}
                    </Label>
                  ))}
                </RadioGroup>
                {errors.reasonCode ? (
                  <p
                    id="cancel-reason-error"
                    role="alert"
                    className="text-danger-ink text-note mt-2"
                  >
                    {errors.reasonCode.message}
                  </p>
                ) : null}
              </div>
            )}
          />
          <div className="space-y-1.5">
            <Label htmlFor="cancel-note">
              Ghi chú{reasonCode === "OTHER" ? " (bắt buộc)" : " (không bắt buộc)"}
            </Label>
            <Textarea
              id="cancel-note"
              rows={3}
              maxLength={CANCELLATION_NOTE_MAX}
              aria-invalid={errors.note ? true : undefined}
              aria-describedby={errors.note ? "cancel-note-error" : undefined}
              {...register("note")}
            />
            {errors.note ? (
              <p id="cancel-note-error" role="alert" className="text-danger-ink text-note">
                {errors.note.message}
              </p>
            ) : null}
          </div>
          {error ? (
            <Notice urgent title="Không thực hiện được">
              {error}
            </Notice>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Quay lại
            </Button>
            <Button
              type="submit"
              disabled={pending}
              className="bg-print-brick text-stock-white hover:bg-print-brick/90"
            >
              {pending ? copy.pending : copy.confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
