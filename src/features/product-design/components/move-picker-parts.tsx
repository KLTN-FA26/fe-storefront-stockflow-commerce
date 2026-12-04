"use client";

import { Folder } from "lucide-react";
import type { ReactNode } from "react";

import { EmptyState } from "@/components/shared";
import { cn } from "@/lib/cn";

import { useProjectDesigns, useProjects } from "../queries";
import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import { designCardView } from "../selectors";
import type { Design } from "../types";
import { DesignImage } from "./design-image";
import { DesignListSkeleton, DesignLoadError } from "./design-list-states";
import { DesignStatusBadge } from "./design-status-badge";

// shortcut: the first 100 open projects only (the BE's page limit), when a customer has more, page this list.
const PROJECTS = { page: 1, size: 100, status: "ACTIVE" } as const;

/** The open projects other than `exceptId`, for the dialog's left column. */
export function useOtherProjects(exceptId: string) {
  const list = useProjects(PROJECTS);
  return { list, projects: (list.data?.items ?? []).filter((p) => p.id !== exceptId) };
}

/**
 * The left column of the move dialogs: the customer's other open projects, one chosen at a time
 * (`selectedId`), each with how full it is.
 */
export function ProjectSidebar({
  exceptId,
  selectedId,
  onSelect,
}: {
  exceptId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { list, projects } = useOtherProjects(exceptId);
  if (list.isPending) return <p className="text-ink-secondary p-2 text-sm">Đang tải dự án...</p>;
  if (list.error && !list.data) {
    return (
      <DesignLoadError
        error={list.error}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      />
    );
  }
  if (projects.length === 0) {
    return <p className="text-ink-secondary p-2 text-sm">Chưa có dự án nào khác đang mở.</p>;
  }
  return (
    <ul aria-label="Dự án" className="space-y-1">
      {projects.map((project) => {
        const selected = project.id === selectedId;
        return (
          <li key={project.id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(project.id)}
              className={cn(
                "focus-visible:ring-accent flex min-h-11 w-full items-center gap-2 rounded-[var(--r-md)] px-3 py-2 text-left outline-none focus-visible:ring-2",
                selected ? "bg-bg-muted text-ink-primary" : "hover:bg-bg-subtle text-ink-secondary",
              )}
            >
              <Folder aria-hidden className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{project.name}</span>
              <span className="text-ink-tertiary shrink-0 text-xs tabular-nums">
                {project.designCount}/{PROJECT_DESIGN_LIMIT}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The designs of the chosen project as small cards, on the right. `aside` adds a line or a check
 * box to each card (what may be moved, and why not).
 */
export function ProjectDesignsPane({
  projectId,
  aside,
  corner,
  only,
  emptyTitle = "Dự án này chưa có bản thiết kế nào",
}: {
  projectId: string;
  aside?: (design: Design) => ReactNode;
  /** Over the picture's top-right corner (the move dialog's check box). */
  corner?: (design: Design) => ReactNode;
  /** Shows only the designs it keeps (the ones that may move); the others are left out. */
  only?: (design: Design) => boolean;
  emptyTitle?: string;
}) {
  const designs = useProjectDesigns(projectId);
  if (designs.isPending) return <DesignListSkeleton />;
  if (designs.error && !designs.data) {
    return (
      <DesignLoadError
        error={designs.error}
        onRetry={() => void designs.refetch()}
        retrying={designs.isFetching}
      />
    );
  }
  const items = (designs.data ?? []).filter((design) => only?.(design) ?? true);
  if (items.length === 0) return <EmptyState title={emptyTitle} />;
  return (
    <ul aria-label="Bản thiết kế của dự án" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {items.map((design) => {
        const { title, subtitle, status } = designCardView(design);
        return (
          <li
            key={design.id}
            className="border-border-default bg-bg-surface flex flex-col overflow-hidden rounded-[var(--r-lg)] border"
          >
            <span className="bg-bg-subtle relative block aspect-[4/3]">
              <DesignImage design={design} alt={`Bản xem trước ${title}`} sizes="220px" compact />
              {corner ? <span className="absolute top-2 right-2">{corner(design)}</span> : null}
            </span>
            <span className="flex flex-col gap-1 p-3">
              <DesignStatusBadge status={status} />
              <span className="text-ink-primary line-clamp-2 text-sm font-semibold">{title}</span>
              <span className="text-ink-tertiary text-xs break-words">{subtitle}</span>
              {aside?.(design)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** The two-column frame: projects on the left, the chosen project's designs on the right. */
export function MovePickerFrame({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-0 flex-1 gap-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
      <nav className="border-border-default min-h-0 overflow-y-auto sm:border-r sm:pr-3">
        {sidebar}
      </nav>
      <div className="min-h-0 overflow-y-auto">{children}</div>
    </div>
  );
}
