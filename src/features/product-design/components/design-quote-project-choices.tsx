"use client";

import { DESIGN_QUOTE_ENTRY_LABELS as L } from "@/constants/design-quote-entry";
import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";

import { describeProjectError } from "../errors";
import { useProjects } from "../queries";
import { ACTION_BUTTON } from "./quote-request-parts";

// shortcut: the first 100 open projects (the BE's page limit), as "Chuyển dự án" lists them.
const PROJECTS = { page: 1, size: 100, status: "ACTIVE" } as const;

/** The open projects, each a one-tap choice; the design joins the one picked. */
export function ProjectChoices({
  busy,
  choosing,
  onChoose,
}: {
  busy: boolean;
  choosing: string | null;
  onChoose: (projectId: string) => void;
}) {
  const list = useProjects(PROJECTS);
  if (list.isPending) return <Skeleton className="h-24 w-full rounded-[var(--r-md)]" />;
  if (list.isError && !list.data) {
    return (
      <Alert tone="danger">
        {describeProjectError(list.error)}{" "}
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          onClick={() => void list.refetch()}
        >
          Thử lại
        </Button>
      </Alert>
    );
  }
  const projects = list.data?.items ?? [];
  if (projects.length === 0) return <p className="text-ink-secondary text-note">{L.noProjects}</p>;
  return (
    <ul aria-label={L.projectsLabel} className="grid gap-2">
      {projects.map((project) => (
        <li
          key={project.id}
          className="border-border-default flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-md)] border p-3"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-ink-primary text-note truncate font-semibold">{project.name}</p>
            <p className="text-ink-tertiary text-note">{L.designCount(project.designCount)}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            className={ACTION_BUTTON}
            disabled={busy}
            aria-label={L.chooseFor(project.name)}
            onClick={() => onChoose(project.id)}
          >
            {choosing === project.id ? L.choosing : L.choose}
          </Button>
        </li>
      ))}
    </ul>
  );
}
