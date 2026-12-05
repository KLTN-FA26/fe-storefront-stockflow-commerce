"use client";

import { useState } from "react";

import { Alert, EmptyState } from "@/components/shared";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { describeDesignError } from "../errors";
import { useMoveDesign } from "../mutations";
import { canMoveFromProject } from "../project-rules";
import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import type { DesignProject } from "../types";
import { MOVE_DIALOG_CLASS } from "./move-design-dialog";
import { MovePickerFrame, ProjectDesignsPane, ProjectSidebar } from "./move-picker-parts";
import { DIALOG_FIXED_FOOTER } from "./quote-request-parts";

function MoveIntoBody({ project, onDone }: { project: DesignProject; onDone: () => void }) {
  const [fromId, setFromId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  // Bound to the project the designs leave; a new choice of project starts a new choice of designs.
  const move = useMoveDesign(fromId ?? project.id);
  const room = PROJECT_DESIGN_LIMIT - project.designCount;
  const over = chosen.size > room;

  const pick = (id: string) => {
    setFromId(id);
    setChosen(new Set());
    move.reset();
  };
  const toggle = (id: string, checked: boolean) =>
    setChosen((now) => {
      const next = new Set(now);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  const moveAll = async () => {
    try {
      // One after the other: each is the BE's add, and the project's count must hold between them.
      for (const designId of chosen) await move.mutateAsync({ designId, toId: project.id });
      toast.success(`Đã chuyển ${chosen.size} bản vào dự án ${project.name}`);
      onDone();
    } catch {
      // `move.error` says why; the designs moved so far stay moved.
    }
  };

  return (
    <>
      <MovePickerFrame
        sidebar={<ProjectSidebar exceptId={project.id} selectedId={fromId} onSelect={pick} />}
      >
        {fromId ? (
          <ProjectDesignsPane
            key={fromId}
            projectId={fromId}
            // Only what may move is listed: a design under review stays where it is.
            // Backend phải re-check (BR-23.4)
            only={(design) => canMoveFromProject(design).allowed}
            emptyTitle="Dự án này không có bản nào chuyển được (bản đang chờ duyệt không chuyển được)"
            corner={(design) => (
              <label className="bg-bg-surface border-border-default flex size-11 cursor-pointer items-center justify-center rounded-[var(--r-md)] border shadow-[var(--sh-sm)]">
                <Checkbox
                  checked={chosen.has(design.id)}
                  aria-label={`Chọn ${design.name} để chuyển vào ${project.name}`}
                  onCheckedChange={(next) => toggle(design.id, next === true)}
                />
              </label>
            )}
          />
        ) : (
          <EmptyState
            title="Chọn dự án"
            description="Chọn một dự án ở cột bên trái để xem các bản có thể chuyển vào dự án này."
          />
        )}
      </MovePickerFrame>
      {move.isError ? <Alert tone="danger">{describeDesignError(move.error)}</Alert> : null}
      {over ? (
        <Alert tone="danger">{`Dự án này chỉ còn chỗ cho ${Math.max(room, 0)} bản.`}</Alert>
      ) : null}
      <DialogFooter className={DIALOG_FIXED_FOOTER}>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          disabled={move.isPending}
          onClick={onDone}
        >
          Huỷ
        </Button>
        <Button
          type="button"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          disabled={chosen.size === 0 || over || move.isPending}
          onClick={() => void moveAll()}
        >
          {move.isPending
            ? "Đang chuyển..."
            : chosen.size > 0
              ? `Chuyển ${chosen.size} bản vào dự án này`
              : "Chuyển vào dự án này"}
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * "Chuyển thiết kế vào dự án": the customer's other open projects on the left; choosing one lists its
 * designs that may move (not under review, the others are left out) with a check box; the chosen ones move into this
 * project (BR-23.4: a design changes project by moving, the BE takes it out of the other one).
 */
export function MoveIntoProjectDialog({
  project,
  open,
  onOpenChange,
}: {
  project: DesignProject;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={MOVE_DIALOG_CLASS}>
        <DialogHeader>
          <DialogTitle className="text-ink-primary text-lg font-semibold">
            Chuyển thiết kế vào “{project.name}”
          </DialogTitle>
          <DialogDescription className="text-ink-secondary text-sm">
            Chọn bản thiết kế từ dự án khác. Bản được chuyển rời dự án cũ và giữ nguyên nội dung.
          </DialogDescription>
        </DialogHeader>
        {open ? <MoveIntoBody project={project} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
