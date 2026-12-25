"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { Notice } from "@/components/storefront/desk/notice";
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
import { Textarea } from "@/components/ui/textarea";

import { QUOTE_FEEDBACK_MAX, quoteFeedbackFormSchema } from "../schemas";

type FeedbackValues = z.output<typeof quoteFeedbackFormSchema>;

interface QuoteChangeRequestDialogProps {
  open: boolean;
  quoteNumber: string;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  /** Why the last attempt failed, kept in the dialog so the customer can retry. */
  error: string | undefined;
  onSubmit: (feedback: string) => void;
}

/** "Yêu cầu sửa" (14 §4.1 step 4): what to change, required, at most 2000 characters. */
export function QuoteChangeRequestDialog({
  open,
  quoteNumber,
  onOpenChange,
  pending,
  error,
  onSubmit,
}: QuoteChangeRequestDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FeedbackValues>({
    resolver: zodResolver(quoteFeedbackFormSchema),
    defaultValues: { feedback: "" },
  });

  useEffect(() => {
    if (open) reset({ feedback: "" });
  }, [open, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form
          onSubmit={handleSubmit((form) => onSubmit(form.feedback))}
          noValidate
          className="grid gap-5"
        >
          <DialogHeader>
            <DialogTitle>Yêu cầu sửa báo giá {quoteNumber}</DialogTitle>
            <DialogDescription>
              Chúng tôi sẽ gửi bản mới theo yêu cầu này. Từ lúc gửi, Quý khách không chấp nhận bản
              hiện tại được nữa.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="quote-feedback">Nội dung cần sửa (bắt buộc)</Label>
            <Textarea
              id="quote-feedback"
              rows={5}
              maxLength={QUOTE_FEEDBACK_MAX}
              placeholder="Số thùng, giá, ngày giao hoặc địa chỉ giao…"
              aria-invalid={errors.feedback ? true : undefined}
              aria-describedby={errors.feedback ? "quote-feedback-error" : undefined}
              {...register("feedback")}
            />
            {errors.feedback ? (
              <p id="quote-feedback-error" role="alert" className="text-danger-ink text-note">
                {errors.feedback.message}
              </p>
            ) : null}
          </div>
          {error ? (
            <Notice urgent title="Chưa gửi được yêu cầu">
              {error}
            </Notice>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Quay lại
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Đang gửi…" : "Gửi yêu cầu sửa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
