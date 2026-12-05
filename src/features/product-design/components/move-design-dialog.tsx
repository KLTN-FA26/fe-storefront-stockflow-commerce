"use client";

import { useState } from "react";

import { Alert, EmptyState } from "@/components/shared";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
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
import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import type { Design } from "../types";
import {
  MovePickerFrame,
  ProjectDesignsPane,
  ProjectSidebar,
  useOtherProjects,
} from "./move-picker-parts";
import { DIALOG_FIXED_FOOTER } from "./quote-request-parts";

export const MOVE_DIALOG_CLASS =
  "bg-bg-surface border-border-default flex h-[min(88dvh,44rem)] flex-col gap-4 overflow-hidden rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0 sm:max-w-5xl";

function MoveBody({
  design,
  fromId,
  onDone,
}: {
  design: Design;
  fromId: string;
  onDone: () => void;
}) {
  const [toId, setToId] = useState<string | null>(null);
  const { projects } = useOtherProjects(fromId);
  const move = useMoveDesign(fromId);
  const target = projects.find((project) => project.id === toId) ?? null;
  const full = target !== null && target.designCount >= PROJECT_DESIGN_LIMIT;

  return (
    <>
      <MovePickerFrame
        sidebar={<ProjectSidebar exceptId={fromId} selectedId={toId} onSelect={setToId} />}
      >
        {target ? (
          <div className="space-y-3">
            <p className="text-ink-secondary text-sm">
              {"Các bản đang có trong "}
              <span className="text-ink-primary font-medium">{target.name}</span>
              {` (${target.designCount}/${PROJECT_DESIGN_LIMIT} bản).`}
            </p>
            <ProjectDesignsPane projectId={target.id} />
          </div>
        ) : (
          <EmptyState
            title="Chọn dự án đích"
            description="Chọn một dự án ở cột bên trái để chuyển bản thiết kế sang."
          />
        )}
      </MovePickerFrame>
      {move.isError ? <Alert tone="danger">{describeDesignError(move.error)}</Alert> : null}
      {full ? <Alert tone="danger">{`Dự án này đã đủ ${PROJECT_DESIGN_LIMIT} bản.`}</Alert> : null}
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
          disabled={!target || full || move.isPending}
          onClick={() =>
            target &&
            move.mutate(
              { designId: design.id, toId: target.id },
              {
                onSuccess: () => {
                  toast.success(`Đã chuyển “${design.name}” sang dự án ${target.name}`);
                  onDone();
                },
              },
            )
          }
        >
          {move.isPending ? "Đang chuyển..." : target ? `Chuyển sang ${target.name}` : "Chuyển"}
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * "Chuyển dự án" (BR-23.4): a design always belongs to a project, so it changes project by moving.
 * The customer picks the target in the left column (never the project it is in) and sees what that
 * project already holds before moving.
 */
export function MoveDesignDialog({
  design,
  fromId,
  open,
  onOpenChange,
}: {
  design: Design;
  fromId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={MOVE_DIALOG_CLASS}>
        <DialogHeader>
          <DialogTitle className="text-ink-primary text-lg font-semibold">
            Chuyển “{design.name}” sang dự án khác
          </DialogTitle>
          <DialogDescription className="text-ink-secondary text-sm">
            Chọn một dự án đang mở. Bản thiết kế rời dự án này và giữ nguyên nội dung.
          </DialogDescription>
        </DialogHeader>
        {/* Unmounts with the dialog: the projects are read afresh each time it opens. */}
        <MoveBody design={design} fromId={fromId} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
