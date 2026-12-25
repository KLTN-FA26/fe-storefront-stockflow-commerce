"use client";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { Notice } from "@/components/storefront/desk/notice";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/cn";

import { describeDesignError, describeProjectError } from "../errors";
import { useProjectDesigns, useProjects } from "../queries";
import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import { designStateName, productLine } from "./design-words";
import { designPanes, goodsOf } from "./project-goods";

import type { Design } from "../types";

// shortcut: the first 100 open projects only (the BE's page limit), when a customer has more, page this list.
const PROJECTS = { page: 1, size: 100, status: "ACTIVE" } as const;

/** The customer's open projects other than `exceptId`. */
export function useOtherProjects(exceptId: string) {
  const list = useProjects(PROJECTS);
  return { list, projects: (list.data?.items ?? []).filter((p) => p.id !== exceptId) };
}

type ProjectsRead = ReturnType<typeof useOtherProjects>;

export function ProjectsUnread({ list }: Pick<ProjectsRead, "list">) {
  return (
    <Notice
      urgent
      title="Chưa tải được danh sách dự án"
      onRetry={() => void list.refetch()}
      retrying={list.isFetching}
    >
      {describeProjectError(list.error)}
    </Notice>
  );
}

export const NoOtherProjects = () => (
  <p className="text-support text-ink-secondary">Chưa có dự án nào khác đang mở.</p>
);

/** The projects a design can come from, by name, one chosen at a time, each with how full it is. */
export function ProjectSidebar({
  projects,
  selectedId,
  onSelect,
}: Pick<ProjectsRead, "projects"> & {
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul aria-label="Dự án" className="grid content-start gap-1">
      {projects.map((project) => {
        const selected = project.id === selectedId;
        return (
          <li key={project.id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(project.id)}
              className={cn(
                "text-note grid w-full cursor-pointer rounded-[var(--r-sm)] px-4 py-2.5 text-left transition-colors",
                selected ? "bg-bg-subtle" : "hover:bg-bg-subtle",
              )}
            >
              <span className={cn("truncate", selected ? "font-semibold" : "font-medium")}>
                {project.name}
              </span>
              <span className="text-ink-secondary tabular-nums">
                {project.designCount}/{PROJECT_DESIGN_LIMIT} bản
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The designs of one project that may move, each to tick; the ones that may not are counted under them. */
export function MovableDesigns({
  projectId,
  intoName,
  movable,
  chosen,
  onToggle,
}: {
  projectId: string;
  /** The project they would go to. */
  intoName: string;
  movable: (design: Design) => boolean;
  chosen: ReadonlySet<string>;
  onToggle: (id: string, chosen: boolean) => void;
}) {
  const designs = useProjectDesigns(projectId);
  const grid = "grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-3";
  if (designs.isPending) {
    return (
      <div
        role="status"
        aria-label="Đang tải danh sách thiết kế"
        className={cn(grid, "animate-pulse motion-reduce:animate-none")}
      >
        {[0, 1, 2].map((index) => (
          <div key={index} className="bg-bg-muted h-44 rounded-[var(--r-md)]" />
        ))}
      </div>
    );
  }
  if (designs.error && !designs.data) {
    return (
      <Notice
        urgent
        title="Chưa tải được các bản thiết kế"
        onRetry={() => void designs.refetch()}
        retrying={designs.isFetching}
      >
        {describeDesignError(designs.error)}
      </Notice>
    );
  }
  const all = designs.data ?? [];
  const items = all.filter(movable);
  const staying = all.length - items.length;
  return (
    <>
      {items.length > 0 ? (
        <ul aria-label="Bản thiết kế của dự án" className={grid}>
          {items.map((design) => (
            <li key={design.id}>
              <label className="outline-ink-primary block cursor-pointer rounded-[var(--r-md)] outline-offset-4 has-[[data-state=checked]]:outline-2">
                <GoodsPicture
                  {...goodsOf(design)}
                  sizes="14rem"
                  className={cn("h-44 rounded-[var(--r-md)]", designPanes)}
                />
                <span className="mt-3 flex items-start gap-3">
                  <Checkbox
                    checked={chosen.has(design.id)}
                    aria-label={`Chọn ${design.name} để chuyển vào ${intoName}`}
                    onCheckedChange={(next) => onToggle(design.id, next === true)}
                    className="border-border-strong mt-0.5 size-5"
                  />
                  <span className="text-note min-w-0">
                    <span className="text-support line-clamp-2 font-semibold break-words">
                      {design.name}
                    </span>
                    <span className="text-ink-secondary block">{productLine(design)}</span>
                    <span className="block">{designStateName(design)}</span>
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
      {staying > 0 || items.length === 0 ? (
        <p className={cn("text-note text-ink-secondary", items.length > 0 && "mt-6")}>
          {items.length === 0
            ? all.length === 0
              ? "Dự án này chưa có bản thiết kế nào."
              : "Dự án này không có bản nào chuyển được: bản đang chờ duyệt phải ở lại."
            : `Còn ${staying} bản đang chờ duyệt nên phải ở lại.`}
        </p>
      ) : null}
    </>
  );
}
