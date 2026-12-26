"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { describeProjectError } from "../errors";
import { useCreateProject } from "../mutations";
import { projectCreateInputSchema } from "../project-schemas";
import { useProjects } from "../queries";
import { ProjectChoice, ProjectChoicesSkeleton, projectChoiceGrid } from "./project-choice";
import { FIELD_ERROR } from "./quote-request-status";
import { useDialogFocus } from "./use-dialog-focus";

// shortcut: the first 100 open projects only (the BE's page limit), as moving a design does; page it past 100.
const PROJECTS = { page: 1, size: 100, status: "ACTIVE" } as const;

/** The radio of a project still to be made; the others are projects' ids. */
const NEW = "new";

/** A new project, named in place: writing its name chooses it. */
function NewProject({
  chosen,
  onChoose,
  name,
  onName,
  issue,
}: {
  chosen: boolean;
  onChoose: () => void;
  name: string;
  onName: (name: string) => void;
  issue: string | undefined;
}) {
  const id = useId();
  return (
    <div className="grid max-w-[32rem] gap-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <RadioGroupItem value={NEW} aria-label="Tạo dự án mới" />
        <span className="text-support font-semibold">Dự án mới</span>
      </label>
      <Input
        value={name}
        aria-label="Tên dự án mới"
        placeholder="Ví dụ: Bộ ly quán Hoa"
        aria-invalid={issue ? true : undefined}
        aria-describedby={issue ? `${id}-error` : undefined}
        onChange={(event) => {
          if (!chosen) onChoose();
          onName(event.target.value);
        }}
      />
      {issue ? (
        <p id={`${id}-error`} role="alert" className={FIELD_ERROR}>
          {issue}
        </p>
      ) : null}
    </div>
  );
}

/** The dialog's body: a new project to name, the open ones to choose, and the button that starts the design. */
function ChooseProject({
  onStart,
  onCancel,
}: {
  onStart: (projectId: string) => void;
  onCancel: () => void;
}) {
  const [picked, setPicked] = useState("");
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const list = useProjects(PROJECTS);
  const create = useCreateProject();
  const projects = list.data?.items ?? [];
  // The first design of all: there is only a new project to choose.
  const none = list.isSuccess && projects.length === 0;
  const choice = picked || (none ? NEW : "");
  const parsed = projectCreateInputSchema.shape.name.safeParse(name.trim());
  const issue =
    touched && choice === NEW && !parsed.success ? parsed.error.issues[0]?.message : undefined;
  const start = () => {
    if (choice !== NEW) return onStart(choice);
    setTouched(true);
    if (!parsed.success) return;
    create.mutate({ name: parsed.data }, { onSuccess: (project) => onStart(project.id) });
  };
  return (
    <>
      <RadioGroup
        aria-label="Dự án"
        value={choice}
        onValueChange={setPicked}
        className="-mx-2 min-h-0 flex-1 content-start gap-7 overflow-y-auto px-2 pb-2"
      >
        <NewProject
          chosen={choice === NEW}
          onChoose={() => setPicked(NEW)}
          name={name}
          onName={setName}
          issue={issue}
        />
        {list.isPending ? (
          <ProjectChoicesSkeleton />
        ) : list.error && !list.data ? (
          <Notice
            urgent
            title="Chưa tải được các dự án đang có"
            onRetry={() => void list.refetch()}
            retrying={list.isFetching}
          >
            {describeProjectError(list.error)}
          </Notice>
        ) : none ? null : (
          <section aria-labelledby="open-projects">
            <h3 id="open-projects" className="text-support mb-4 font-semibold">
              Hoặc dự án đang có
            </h3>
            <div className={projectChoiceGrid}>
              {projects.map((project) => (
                <ProjectChoice key={project.id} project={project} />
              ))}
            </div>
          </section>
        )}
        {create.isError ? (
          <p role="alert" className={FIELD_ERROR}>
            {describeProjectError(create.error)}
          </p>
        ) : null}
      </RadioGroup>
      <DialogFooter className="gap-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="button" disabled={choice === "" || create.isPending} onClick={start}>
          {create.isPending ? "Đang tạo dự án..." : "Bắt đầu thiết kế"}
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * Every design is in a project (docs 12 BR-23): "Thiết kế ngay" asks which one first, a new one named here or one that
 * is open, then opens the launcher for the variant in it.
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
  const focus = useDialogFocus({ waiting: true });
  const start = (projectId: string) =>
    router.push(STORE_ROUTES.design.newFor(variantSlug, projectId));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[min(90dvh,54rem)] flex-col overflow-hidden sm:max-w-5xl"
        {...focus}
      >
        <DialogHeader>
          <DialogTitle>Thiết kế trong dự án nào?</DialogTitle>
          <DialogDescription>
            Các bản trong một dự án dùng chung ảnh và mẫu chữ, xin báo giá riêng hay chung đều được.
          </DialogDescription>
        </DialogHeader>
        {/* Unmounts with the dialog: it opens with nothing chosen and the projects read afresh. */}
        {open ? <ChooseProject onStart={start} onCancel={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
