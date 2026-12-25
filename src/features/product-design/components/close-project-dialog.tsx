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

import { describeProjectError } from "../errors";
import { useArchiveProject } from "../mutations";
import { FIELD_ERROR } from "./quote-request-status";
import { useDialogFocus } from "./use-dialog-focus";

import type { DesignProject } from "../types";

/**
 * "Đóng dự án" (docs 12 BR-22): the project turns read-only for good. A refusal (a design went
 * under review meanwhile, the project changed) stays in the dialog, and the page re-reads.
 */
export function CloseProjectDialog({
  project,
  open,
  onOpenChange,
}: {
  project: DesignProject;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const archive = useArchiveProject(project.id);
  const focus = useDialogFocus();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (archive.isPending) return;
        if (!next) archive.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg" {...focus}>
        <DialogHeader>
          <DialogTitle>Đóng dự án này?</DialogTitle>
          <DialogDescription className="text-pretty">
            Dự án “{project.name}” không nhận thêm bản mới và không mở lại được. Các bản bên trong
            vẫn dùng được.
          </DialogDescription>
        </DialogHeader>
        {archive.isError ? (
          <p role="alert" className={FIELD_ERROR}>
            {describeProjectError(archive.error)}
          </p>
        ) : null}
        <DialogFooter className="gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={archive.isPending}
            onClick={() => onOpenChange(false)}
          >
            Quay lại
          </Button>
          <Button
            type="button"
            disabled={archive.isPending}
            onClick={() =>
              archive.mutate({ version: project.version }, { onSuccess: () => onOpenChange(false) })
            }
          >
            {archive.isPending ? "Đang đóng..." : "Đóng dự án"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
