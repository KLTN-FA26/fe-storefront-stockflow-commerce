"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Alert } from "@/components/shared";
import { DeskTitle } from "@/components/storefront/desk/desk-page";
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
import { FIELD_ERROR, REQUIRED_MARK } from "./quote-request-parts";
import { useDialogFocus } from "./use-dialog-focus";

import type { ReactNode } from "react";
import type { DesignProject } from "../types";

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
    <form onSubmit={submit} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Sửa dự án</DialogTitle>
        <DialogDescription className="sr-only">Đổi tên và mô tả của dự án.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="project-rename" className={REQUIRED_MARK}>
          Tên dự án
        </Label>
        <Input
          id="project-rename"
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "project-rename-error" : undefined}
          {...register("name")}
        />
        {errors.name ? (
          <p id="project-rename-error" role="alert" className={FIELD_ERROR}>
            {errors.name.message}
          </p>
        ) : null}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="project-description">Mô tả (không bắt buộc)</Label>
        <Textarea
          id="project-description"
          rows={3}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? "project-description-error" : undefined}
          {...register("description")}
        />
        {errors.description ? (
          <p id="project-description-error" role="alert" className={FIELD_ERROR}>
            {errors.description.message}
          </p>
        ) : null}
      </div>
      {update.isError ? <Alert tone="danger">{describeProjectError(update.error)}</Alert> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={update.isPending}>
          Hủy
        </Button>
        <Button type="submit" disabled={update.isPending}>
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
export function ProjectTitle({
  project,
  children,
}: {
  project: DesignProject;
  /** What else is done to the project, after the pencil. */
  children?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const focus = useDialogFocus();
  // One run of text, so that the buttons follow the last word also where a long name takes a second line.
  return (
    <div className="heading-page text-chapter mt-1 min-w-0 break-words">
      <DeskTitle className="inline">{project.name}</DeskTitle>
      {project.status === "ACTIVE" ? (
        <span className="ml-2 inline-flex align-middle">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hover:bg-ink-primary/10 size-11 shrink-0"
            aria-label="Sửa tên và mô tả dự án"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden className="size-4.5" />
          </Button>
          <Dialog open={editing} onOpenChange={setEditing}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" {...focus}>
              {/* Mounted on each opening: the form starts from the project as it is now. */}
              {editing ? <EditForm project={project} onDone={() => setEditing(false)} /> : null}
            </DialogContent>
          </Dialog>
          {children}
        </span>
      ) : null}
    </div>
  );
}
