"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { formatNumber } from "@/lib/format/number";

import { requestReprintInputSchema } from "../../schemas";

import { CardDialog } from "./card-dialog";
import { NoteField } from "./note-field";

import type { z } from "zod";

type ReprintForm = z.infer<typeof requestReprintInputSchema>;

/** What the customer is answering: one SKU (`line`, D137) or every one that waits (null). */
export interface SampleCardTarget {
  kind: "approve" | "reprint";
  line: string | null;
  name: string;
  /** How many are answered at once. */
  count?: number;
}

interface SampleCardDialogsProps {
  messageId: string;
  target: SampleCardTarget | null;
  onClose: () => void;
  pending: boolean;
  error: string | null;
  onApprove: (line: string | null) => void;
  onReprint: (line: string | null, note: string) => void;
}

/**
 * The two answers' dialogs: approving starts mass printing, which cannot be undone, so it is confirmed first (SF-UX-25);
 * a reprint says what to change.
 */
export function SampleCardDialogs({
  messageId,
  target,
  onClose,
  pending,
  error,
  onApprove,
  onReprint,
}: SampleCardDialogsProps) {
  const reprintOpen = target?.kind === "reprint";
  const { register, handleSubmit, reset, formState } = useForm<ReprintForm>({
    resolver: zodResolver(requestReprintInputSchema),
    defaultValues: { note: "" },
  });
  useEffect(() => {
    if (reprintOpen) reset({ note: "" });
  }, [reprintOpen, reset]);
  const close = (open: boolean) => (open ? undefined : onClose());

  return (
    <>
      <CardDialog
        open={target?.kind === "approve"}
        onOpenChange={close}
        title={
          target?.count
            ? `Duyệt cả ${formatNumber(target.count)} mẫu?`
            : L.card.approveTitle(target?.name ?? "")
        }
        description={L.card.approveDescription}
        confirm={L.approve}
        pending={pending}
        error={error}
        onSubmit={(event) => {
          event.preventDefault();
          onApprove(target?.line ?? null);
        }}
      />
      <CardDialog
        open={reprintOpen}
        onOpenChange={close}
        title={L.card.reprintTitle(target?.name ?? "")}
        description="Chúng tôi in lại theo điều Quý khách ghi ở đây."
        confirm={L.card.reprintConfirm}
        pending={pending}
        error={error}
        onSubmit={handleSubmit((values) => onReprint(target?.line ?? null, values.note))}
      >
        <NoteField
          id={`reprint-note-${messageId}`}
          label={L.noteLabel}
          placeholder="Màu in, vị trí hình hoặc độ nét"
          maxLength={PRINT_SAMPLE_CONFIG.noteMax}
          error={formState.errors.note?.message}
          {...register("note")}
        />
      </CardDialog>
    </>
  );
}
