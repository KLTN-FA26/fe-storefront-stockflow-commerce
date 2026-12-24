"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Alert } from "@/components/shared";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { describeProjectError } from "../errors";
import { useUpdateProject } from "../mutations";
import { projectCreateInputSchema } from "../project-schemas";
import type { DesignProject } from "../types";
import { DIALOG_FIXED_FOOTER, REQUIRED_MARK } from "./quote-request-parts";

/** What the form holds: the name, and the description as text (empty stands for none). */
const formSchema = projectCreateInputSchema
  .pick({ name: true })
  .extend({ description: projectCreateInputSchema.shape.description.unwrap().unwrap() });
type FormValues = { name: string; description: string };

function EditForm({ project, onDone }: { project: DesignProject; onDone: () => void }) {
  const update = useUpdateProject(project.id);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: project.name, description: project.description ?? "" },
  });
  const submit = handleSubmit(({ name, description }) =>
    update.mutate(
      {
        name,
        description: description.trim() === "" ? null : description,
        version: project.version,
      },
      { onSuccess: onDone },
    ),
  );
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Sửa dự án</DialogTitle>
        <DialogDescription>Đổi tên và mô tả của dự án.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="project-rename" className={REQUIRED_MARK}>
          Tên dự án
        </Label>
        <Input
          id="project-rename"
          autoFocus
          className="min-h-11"
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "project-rename-error" : undefined}
          {...register("name")}
        />
        {errors.name ? (
          <p id="project-rename-error" role="alert" className="text-danger-ink text-sm">
            {errors.name.message}
          </p>
        ) : null}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="project-description">Mô tả dự án</Label>
        <Textarea
          id="project-description"
          rows={3}
          placeholder="Không bắt buộc"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? "project-description-error" : undefined}
          {...register("description")}
        />
        {errors.description ? (
          <p id="project-description-error" role="alert" className="text-danger-ink text-sm">
            {errors.description.message}
          </p>
        ) : null}
      </div>
      {update.isError ? <Alert tone="danger">{describeProjectError(update.error)}</Alert> : null}
      <DialogFooter className={DIALOG_FIXED_FOOTER}>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-5"
          onClick={onDone}
          disabled={update.isPending}
        >
          Hủy
        </Button>
        <Button
          type="submit"
          className="min-h-11 rounded-[var(--r-md)] px-5"
          disabled={update.isPending}
        >
          {update.isPending ? "Đang lưu..." : "Lưu"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * The project's name as the page's heading, with its pencil while the project is open: the name and
 * description are edited in a dialog ("Sửa dự án"), like "Tạo dự án".
 */
export function ProjectTitle({ project }: { project: DesignProject }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex min-w-0 items-center gap-1">
      <h1 className="font-display text-ink-primary min-w-0 text-2xl font-bold break-words sm:text-3xl">
        {project.name}
      </h1>
      {project.status === "ACTIVE" ? (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-[var(--r-md)]"
            aria-label="Sửa tên và mô tả dự án"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden className="size-4" />
          </Button>
          <Dialog open={editing} onOpenChange={setEditing}>
            <DialogContent className="bg-bg-surface border-border-default max-h-[90dvh] gap-4 overflow-y-auto rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0 sm:max-w-md">
              {/* Mounted on each opening: the form starts from the project as it is now. */}
              {editing ? <EditForm project={project} onDone={() => setEditing(false)} /> : null}
            </DialogContent>
          </Dialog>
        </>
      ) : null}
    </div>
  );
}
