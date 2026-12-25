"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { QUOTE_FEEDBACK_MAX, requestChangesInputSchema } from "../../schemas";

import { CardDialog } from "./card-dialog";
import { NoteField } from "./note-field";

import type { z } from "zod";

const changesFormSchema = requestChangesInputSchema.pick({ note: true });
type ChangesForm = z.infer<typeof changesFormSchema>;

interface ChangesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  error: string | null;
  onRequest: (note: string) => void;
}

/** REQUEST_CHANGES: what we should change, required. */
export function RequestChangesDialog({
  open,
  onOpenChange,
  pending,
  error,
  onRequest,
}: ChangesDialogProps) {
  const { register, handleSubmit, reset, formState } = useForm<ChangesForm>({
    resolver: zodResolver(changesFormSchema),
    defaultValues: { note: "" },
  });
  useEffect(() => {
    if (open) reset({ note: "" });
  }, [open, reset]);
  return (
    <CardDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Yêu cầu sửa báo giá"
      description="Chúng tôi sẽ gửi bản mới tại đây. Từ lúc gửi yêu cầu, bản hiện tại không chấp nhận được nữa."
      confirm="Gửi yêu cầu sửa"
      pending={pending}
      error={error}
      onSubmit={handleSubmit((values) => onRequest(values.note))}
    >
      <NoteField
        id="quote-change-note"
        label="Nội dung cần sửa (bắt buộc)"
        placeholder="Số thùng, giá, ngày giao hoặc địa chỉ giao"
        maxLength={QUOTE_FEEDBACK_MAX}
        error={formState.errors.note?.message}
        {...register("note")}
      />
    </CardDialog>
  );
}
