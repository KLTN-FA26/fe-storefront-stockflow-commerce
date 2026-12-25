"use client";

import { useRef } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { FormEventHandler, ReactNode } from "react";

interface CardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirm: string;
  pending: boolean;
  /** The confirm button waits for something besides the send (e.g. the pricing still loading). */
  confirmDisabled?: boolean;
  /** Why the last attempt failed, kept in the dialog so the customer can fix it and retry. */
  error: string | null;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children?: ReactNode;
}

/** A form dialog for a card action (accept a quote, ask for changes, have a sample printed again). */
export function CardDialog({
  open,
  onOpenChange,
  title,
  description,
  confirm,
  pending,
  confirmDisabled = false,
  error,
  onSubmit,
  children,
}: CardDialogProps) {
  const back = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-xl"
        // At what has to be written, else at the way back: never at a link that happens to stand first.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          const dialog = event.currentTarget as HTMLElement | null;
          (dialog?.querySelector<HTMLElement>("textarea") ?? back.current)?.focus();
        }}
      >
        <form onSubmit={onSubmit} noValidate className="grid min-w-0 gap-5">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children ? (
            // Room at the sides for the focus ring of what stands in it.
            <div className="-mx-1.5 max-h-[58dvh] min-w-0 space-y-5 overflow-y-auto px-1.5 pb-1">
              {children}
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-danger-ink">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button ref={back} type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Quay lại
            </Button>
            <Button type="submit" disabled={pending || confirmDisabled}>
              {pending ? "Đang gửi" : confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
