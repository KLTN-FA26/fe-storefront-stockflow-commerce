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

import { describeDesignError } from "../errors";
import { useMoveDesign } from "../mutations";
import { canMoveFromProject } from "../project-rules";
import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import {
  MovableDesigns,
  NoOtherProjects,
  ProjectSidebar,
  ProjectsUnread,
  useOtherProjects,
} from "./move-picker-parts";
import { FIELD_ERROR } from "./quote-request-status";
import { useDialogFocus } from "./use-dialog-focus";

import type { DesignProject } from "../types";

function MoveIntoBody({ project, onDone }: { project: DesignProject; onDone: () => void }) {
  const { list, projects } = useOtherProjects(project.id);
  const [picked, setPicked] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  // One that has designs is open from the start: the first thing to do is to tick them.
  const fromId = picked ?? (projects.find((other) => other.designCount > 0) ?? projects[0])?.id;
  // Bound to the project the designs leave; a new choice of project starts a new choice of designs.
  const move = useMoveDesign(fromId ?? project.id);
  const room = Math.max(PROJECT_DESIGN_LIMIT - project.designCount, 0);
  const over = chosen.size > room;

  const pick = (id: string) => {
    setPicked(id);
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
      <div className="grid min-h-0 flex-1 gap-x-8 gap-y-5 overflow-y-auto sm:grid-cols-[15rem_minmax(0,1fr)] sm:overflow-hidden">
        {list.isPending ? (
          <p role="status" className="text-support text-ink-secondary">
            Đang tải dự án...
          </p>
        ) : list.error && !list.data ? (
          <ProjectsUnread list={list} />
        ) : !fromId ? (
          <NoOtherProjects />
        ) : (
          <>
            <nav aria-label="Dự án khác" className="min-h-0 sm:overflow-y-auto">
              <ProjectSidebar projects={projects} selectedId={fromId} onSelect={pick} />
            </nav>
            <div className="-mx-2 min-h-0 px-2 pt-2 pb-2 sm:overflow-y-auto">
              <MovableDesigns
                key={fromId}
                projectId={fromId}
                intoName={project.name}
                // Backend phải re-check (BR-23.4)
                movable={(design) => canMoveFromProject(design).allowed}
                chosen={chosen}
                onToggle={toggle}
              />
            </div>
          </>
        )}
      </div>
      {move.isError ? (
        <p role="alert" className={FIELD_ERROR}>
          {describeDesignError(move.error)}
        </p>
      ) : null}
      {over ? (
        <p role="alert" className={FIELD_ERROR}>{`Dự án này chỉ còn chỗ cho ${room} bản.`}</p>
      ) : null}
      <DialogFooter className="gap-3">
        <Button type="button" variant="outline" disabled={move.isPending} onClick={onDone}>
          Hủy
        </Button>
        <Button
          type="button"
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
 * The customer's other open projects, by name, and beside them the designs of one that may move (those under review stay
 * where they are); the ticked ones come into this project (BR-23.4: a design changes project by moving, the BE takes it
 * out of the other one).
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
  const focus = useDialogFocus({ waiting: true });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[min(88dvh,40rem)] flex-col overflow-hidden sm:max-w-5xl"
        {...focus}
      >
        <DialogHeader>
          <DialogTitle>Chuyển bản có sẵn vào “{project.name}”</DialogTitle>
          <DialogDescription>
            Bản được chuyển rời dự án cũ và giữ nguyên nội dung.
          </DialogDescription>
        </DialogHeader>
        {open ? <MoveIntoBody project={project} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
