"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { requestReprintInputSchema } from "../../schemas";
import { CardDialog } from "./card-dialog";

type ReprintForm = z.infer<typeof requestReprintInputSchema>;

/** What the customer is answering: one SKU (`line`, D137) or, on a card posted before, the whole round (null). */
export interface SampleCardTarget {
  kind: "approve" | "reprint";
  line: string | null;
  name: string;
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
  const noteError = formState.errors.note?.message;
  const noteId = `reprint-note-${messageId}`;

  return (
    <>
      <ConfirmDialog
        open={target?.kind === "approve"}
        onOpenChange={(open) => (open ? undefined : onClose())}
        title={L.card.approveTitle(target?.name ?? "")}
        description={L.card.approveDescription}
        confirmLabel={L.approve}
        cancelLabel={L.confirmBack}
        variant="default"
        onConfirm={() => onApprove(target?.line ?? null)}
      />
      <CardDialog
        open={reprintOpen}
        onOpenChange={(open) => (open ? undefined : onClose())}
        title={L.card.reprintTitle(target?.name ?? "")}
        description={L.card.reprintDescription}
        confirm={L.card.reprintConfirm}
        pending={pending}
        error={error}
        onSubmit={handleSubmit((values) => onReprint(target?.line ?? null, values.note))}
      >
        <div className="space-y-1.5">
          <Label htmlFor={noteId} className="text-sm font-medium">
            {L.noteLabel}
          </Label>
          <Textarea
            id={noteId}
            rows={4}
            maxLength={PRINT_SAMPLE_CONFIG.noteMax}
            aria-invalid={noteError ? true : undefined}
            aria-describedby={noteError ? `${noteId}-error` : undefined}
            {...register("note")}
          />
          {noteError ? (
            <p id={`${noteId}-error`} role="alert" className="text-danger-ink text-sm">
              {noteError}
            </p>
          ) : null}
        </div>
      </CardDialog>
    </>
  );
}
