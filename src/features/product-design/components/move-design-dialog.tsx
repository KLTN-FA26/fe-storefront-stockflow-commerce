"use client";

import { Alert, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { describeDesignError } from "../errors";
import { useMoveDesign } from "../mutations";
import { useProjects } from "../queries";
import type { Design } from "../types";
import { DesignListSkeleton, DesignLoadError } from "./design-list-states";

// shortcut: the first 100 open projects only (the BE's page limit), when a customer has more, page this list.
const PROJECTS = { page: 1, size: 100, status: "ACTIVE" } as const;

function TargetList({
  design,
  fromId,
  onMoved,
}: {
  design: Design;
  fromId: string;
  onMoved: () => void;
}) {
  const list = useProjects(PROJECTS);
  const move = useMoveDesign(fromId);
  const targets = (list.data?.items ?? []).filter((project) => project.id !== fromId);

  if (list.isPending) return <DesignListSkeleton />;
  if (list.error && !list.data) {
    return (
      <DesignLoadError
        error={list.error}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      />
    );
  }
  return (
    <div className="space-y-3">
      {move.isError ? <Alert tone="danger">{describeDesignError(move.error)}</Alert> : null}
      {targets.length === 0 ? (
        <EmptyState
          title="Chưa có dự án nào khác"
          description="Tạo thêm một dự án rồi chuyển bản thiết kế sang."
        />
      ) : (
        <ul aria-label="Dự án có thể chuyển sang" className="space-y-2">
          {targets.map((project) => (
            <li
              key={project.id}
              className="border-border-default flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-md)] border p-3"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-ink-primary truncate text-sm font-semibold">{project.name}</p>
                <p className="text-ink-tertiary text-xs">{project.designCount} bản</p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-[var(--r-md)] px-4"
                disabled={move.isPending}
                aria-label={`Chuyển sang ${project.name}`}
                onClick={() =>
                  move.mutate({ designId: design.id, toId: project.id }, { onSuccess: onMoved })
                }
              >
                {move.isPending && move.variables?.toId === project.id
                  ? "Đang chuyển..."
                  : "Chuyển"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "Chuyển dự án" (BR-23.4): a design always belongs to a project, so it changes project by moving. */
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
      <DialogContent className="bg-bg-surface border-border-default max-h-[90dvh] gap-4 overflow-y-auto rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-ink-primary text-lg font-semibold">
            Chuyển “{design.name}” sang dự án khác
          </DialogTitle>
          <DialogDescription className="text-ink-secondary text-sm">
            Chọn một dự án đang mở. Bản thiết kế rời dự án này và giữ nguyên nội dung.
          </DialogDescription>
        </DialogHeader>
        {/* Unmounts with the dialog: the projects are read afresh each time it opens. */}
        <TargetList design={design} fromId={fromId} onMoved={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
