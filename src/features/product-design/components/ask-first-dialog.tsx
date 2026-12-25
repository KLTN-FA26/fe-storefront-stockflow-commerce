"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useDialogFocus } from "./use-dialog-focus";

/** A question before something that cannot be taken back: what will happen, the way out first, then the deed. */
export function AskFirstDialog({
  open,
  onOpenChange,
  title,
  children,
  keep,
  deed,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen. */
  children: string;
  keep: string;
  deed: string;
  onConfirm: () => void;
}) {
  const focus = useDialogFocus();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" {...focus}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-pretty">{children}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {keep}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="text-danger-ink"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {deed}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
