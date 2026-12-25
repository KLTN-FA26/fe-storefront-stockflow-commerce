"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

import { describeProjectError } from "../errors";
import { useCreateProject } from "../mutations";
import { PROJECT_DESIGN_LIMIT, projectCreateInputSchema } from "../project-schemas";
import { useProjectDesigns, useProjects } from "../queries";
import type { ProjectSummary } from "../types";
import { DesignListSkeleton, DesignLoadError } from "./design-list-states";
import { PreviewStrip } from "./project-card";

// shortcut: the first 100 open projects only (the BE's page limit), as "Chuyển dự án" does; page it past 100.
const PROJECTS = { page: 1, size: 100, status: "ACTIVE" } as const;

/** "Dự án mới" as a tile among the projects: ticked, it asks for the new project's name in place. */
function NewProjectTile({
  checked,
  onCheck,
  name,
  onName,
  issue,
}: {
  checked: boolean;
  onCheck: () => void;
  name: string;
  onName: (name: string) => void;
  issue: string | undefined;
}) {
  return (
    <li>
      <div
        className={cn(
          "flex h-full flex-col rounded-[var(--r-lg)] border border-dashed transition-[border-color,box-shadow]",
          checked
            ? "border-accent ring-accent bg-accent/5 ring-2"
            : "border-border-strong hover:border-ink-tertiary",
        )}
      >
        <label className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 p-4 text-center">
          <span className="bg-bg-subtle text-ink-secondary flex size-11 items-center justify-center rounded-full">
            <Plus aria-hidden className="size-5" />
          </span>
          <span className="flex items-center gap-2">
            <Checkbox
              checked={checked}
              aria-label="Tạo dự án mới"
              onCheckedChange={(next) => (next === true ? onCheck() : undefined)}
              className="size-5"
            />
            <span className="text-ink-primary text-sm font-semibold">Dự án mới</span>
          </span>
          <span className="text-ink-tertiary text-xs">
            Bản thiết kế này là bản đầu tiên của dự án
          </span>
        </label>
        {checked ? (
          <div className="grid gap-1 px-3 pb-3">
            <Input
              autoFocus
              value={name}
              aria-label="Tên dự án mới"
              placeholder="Tên dự án, ví dụ: Bộ ly quán Hoa"
              aria-invalid={issue ? true : undefined}
              aria-describedby={issue ? "new-project-name-error" : undefined}
              onChange={(event) => onName(event.target.value)}
              className="bg-bg-surface min-h-11 rounded-[var(--r-md)]"
            />
            {issue ? (
              <p id="new-project-name-error" role="alert" className="text-danger-ink text-xs">
                {issue}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

/**
 * One open project as on the projects page - its previews, name and how full it is - with a tick to choose it; a full
 * one cannot be chosen.
 */
function ProjectTile({
  project,
  checked,
  onCheck,
}: {
  project: ProjectSummary;
  checked: boolean;
  onCheck: (projectId: string) => void;
}) {
  const designs = useProjectDesigns(project.id).data;
  // docs 12 BR-23: a project holds at most PROJECT_DESIGN_LIMIT designs.
  const full = project.designCount >= PROJECT_DESIGN_LIMIT;
  return (
    <li>
      <label
        className={cn(
          "bg-bg-surface relative flex h-full flex-col overflow-hidden rounded-[var(--r-lg)] border shadow-[var(--sh-sm)] transition-[border-color,box-shadow]",
          checked ? "border-accent ring-accent bg-accent/5 ring-2" : "border-border-default",
          full
            ? "cursor-not-allowed opacity-60"
            : "hover:border-border-strong cursor-pointer hover:shadow-[var(--sh-md)]",
        )}
      >
        <PreviewStrip designs={designs} count={project.designCount} name={project.name} />
        <span className="flex flex-1 items-start gap-3 p-3">
          <Checkbox
            checked={checked}
            disabled={full}
            aria-label={`Chọn dự án ${project.name}`}
            onCheckedChange={(next) => (next === true ? onCheck(project.id) : undefined)}
            className="mt-0.5 size-5 shrink-0"
          />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-ink-primary line-clamp-2 text-sm font-semibold break-words">
              {project.name}
            </span>
            <span className="text-ink-tertiary text-xs tabular-nums">
              {full
                ? `Đã đủ ${PROJECT_DESIGN_LIMIT} bản, không thêm được`
                : `${project.designCount} bản thiết kế (tối đa ${PROJECT_DESIGN_LIMIT})`}
            </span>
          </span>
        </span>
      </label>
    </li>
  );
}

type Choice = { kind: "existing"; project: ProjectSummary } | { kind: "new" } | null;

/**
 * The customer's open projects to start the design in, as tiles like the projects page, "Dự án mới" first - one ticked
 * at a time. With no project yet, "Dự án mới" is ticked for the customer.
 */
function ProjectChoices({
  choice,
  onChoose,
  newTile,
}: {
  choice: Choice;
  onChoose: (choice: Choice) => void;
  newTile: (checked: boolean) => ReactNode;
}) {
  const list = useProjects(PROJECTS);
  const projects = list.data?.items ?? [];
  const none = list.isSuccess && projects.length === 0;
  useEffect(() => {
    if (none && choice === null) onChoose({ kind: "new" });
  }, [none, choice, onChoose]);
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
    <ul aria-label="Dự án" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {newTile(choice?.kind === "new")}
      {projects.map((project) => (
        <ProjectTile
          key={project.id}
          project={project}
          checked={choice?.kind === "existing" && choice.project.id === project.id}
          onCheck={() => onChoose({ kind: "existing", project })}
        />
      ))}
    </ul>
  );
}

/** The dialog's body: the projects to tick ("Dự án mới" among them) and the bar that starts the design. */
function ChooseProject({
  onStart,
  onCancel,
}: {
  onStart: (projectId: string) => void;
  onCancel: () => void;
}) {
  const [choice, setChoice] = useState<Choice>(null);
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const create = useCreateProject();
  const parsed = projectCreateInputSchema.shape.name.safeParse(name.trim());
  const issue = touched && !parsed.success ? parsed.error.issues[0]?.message : undefined;
  const start = () => {
    if (choice?.kind === "existing") return onStart(choice.project.id);
    if (choice?.kind !== "new") return;
    setTouched(true);
    if (!parsed.success) return;
    create.mutate({ name: parsed.data }, { onSuccess: (project) => onStart(project.id) });
  };
  return (
    <>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-1">
        <ProjectChoices
          choice={choice}
          onChoose={setChoice}
          newTile={(checked) => (
            <NewProjectTile
              key="new"
              checked={checked}
              onCheck={() => setChoice({ kind: "new" })}
              name={name}
              onName={setName}
              issue={issue}
            />
          )}
        />
        {create.isError ? <Alert tone="danger">{describeProjectError(create.error)}</Alert> : null}
      </div>
      <footer className="border-border-default -mx-[var(--card-pad)] -mb-[var(--card-pad)] flex flex-wrap items-center gap-3 border-t px-[var(--card-pad)] py-3">
        <p role="status" className="text-ink-secondary min-w-0 text-sm">
          {choice?.kind === "existing" ? (
            <>
              Đã chọn <span className="text-ink-primary font-medium">{choice.project.name}</span>
            </>
          ) : choice?.kind === "new" ? (
            name.trim() ? (
              <>
                Tạo dự án mới <span className="text-ink-primary font-medium">“{name.trim()}”</span>
              </>
            ) : (
              "Đặt tên cho dự án mới"
            )
          ) : (
            "Chọn một dự án để bắt đầu thiết kế"
          )}
        </p>
        <div className="ml-auto flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            onClick={onCancel}
          >
            Hủy
          </Button>
          <Button
            type="button"
            className="min-h-11 rounded-[var(--r-md)] px-5"
            disabled={choice === null || create.isPending}
            onClick={start}
          >
            {create.isPending ? "Đang tạo dự án..." : "Bắt đầu thiết kế"}
          </Button>
        </div>
      </footer>
    </>
  );
}

/**
 * Every design is in a project (docs 12 BR-23): "Thiết kế" asks which one first - an open project ticked, or a new one
 * named here - then opens the launcher for the variant in it.
 */
export function ChooseProjectDialog({
  variantSlug,
  open,
  onOpenChange,
}: {
  variantSlug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const start = (projectId: string) =>
    router.push(STORE_ROUTES.design.newFor(variantSlug, projectId));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-bg-surface border-border-default flex h-[min(88dvh,46rem)] flex-col gap-4 overflow-hidden rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0 sm:max-w-[min(72rem,calc(100%-3rem))]">
        <DialogHeader>
          <DialogTitle className="text-ink-primary text-xl font-semibold">
            Thiết kế trong dự án nào?
          </DialogTitle>
          <DialogDescription className="text-ink-secondary text-sm">
            Mỗi bản thiết kế nằm trong một dự án. Tick một dự án đang mở, hoặc tick “Dự án mới” và
            đặt tên.
          </DialogDescription>
        </DialogHeader>
        {/* Unmounts with the dialog: it opens with nothing ticked and the projects read afresh. */}
        {open ? <ChooseProject onStart={start} onCancel={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

/** A button that asks for the project (`ChooseProjectDialog`) before a design starts on the variant. */
export function DesignNowButton({
  variantSlug,
  children,
  className,
  variant = "default",
}: {
  variantSlug: string;
  children: ReactNode;
  className?: string | undefined;
  variant?: "default" | "outline";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <ChooseProjectDialog variantSlug={variantSlug} open={open} onOpenChange={setOpen} />
    </>
  );
}
