"use client";

import { useState } from "react";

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
import { RadioGroup } from "@/components/ui/radio-group";

import { describeDesignError } from "../errors";
import { useMoveDesign } from "../mutations";
import { NoOtherProjects, ProjectsUnread, useOtherProjects } from "./move-picker-parts";
import { ProjectChoice, ProjectChoicesSkeleton, projectChoiceGrid } from "./project-choice";
import { FIELD_ERROR } from "./quote-request-status";
import { useDialogFocus } from "./use-dialog-focus";

import type { Design } from "../types";

function MoveBody({
  design,
  fromId,
  onDone,
}: {
  design: Design;
  fromId: string;
  onDone: () => void;
}) {
  const [toId, setToId] = useState("");
  const { list, projects } = useOtherProjects(fromId);
  const move = useMoveDesign(fromId);
  const target = projects.find((project) => project.id === toId) ?? null;

  return (
    <>
      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-2">
        {list.isPending ? (
          <ProjectChoicesSkeleton />
        ) : list.error && !list.data ? (
          <ProjectsUnread list={list} />
        ) : projects.length === 0 ? (
          <NoOtherProjects />
        ) : (
          <RadioGroup
            aria-label="Dự án nhận bản này"
            value={toId}
            onValueChange={setToId}
            className={projectChoiceGrid}
          >
            {projects.map((project) => (
              <ProjectChoice key={project.id} project={project} />
            ))}
          </RadioGroup>
        )}
      </div>
      {move.isError ? (
        <p role="alert" className={FIELD_ERROR}>
          {describeDesignError(move.error)}
        </p>
      ) : null}
      <DialogFooter className="gap-3">
        <Button type="button" variant="outline" disabled={move.isPending} onClick={onDone}>
          Hủy
        </Button>
        <Button
          type="button"
          className="max-w-full"
          disabled={!target || move.isPending}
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
          <span className="truncate">
            {move.isPending ? "Đang chuyển..." : target ? `Chuyển sang ${target.name}` : "Chuyển"}
          </span>
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * "Chuyển sang dự án khác" (BR-23.4): a design always belongs to a project, so it changes project by moving. The customer
 * picks the target (never the project it is in) by the goods it already holds.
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
  const focus = useDialogFocus({ waiting: true });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[min(90dvh,48rem)] flex-col overflow-hidden sm:max-w-5xl"
        {...focus}
      >
        <DialogHeader>
          <DialogTitle>Chuyển “{design.name}” sang dự án khác</DialogTitle>
          <DialogDescription>Bản thiết kế rời dự án này và giữ nguyên nội dung.</DialogDescription>
        </DialogHeader>
        {/* Unmounts with the dialog: the projects are read afresh each time it opens. */}
        <MoveBody design={design} fromId={fromId} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
