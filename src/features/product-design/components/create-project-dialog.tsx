"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { STORE_ROUTES } from "@/constants";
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

import { ApiError } from "@/lib/api/error";

import { describeProjectError } from "../errors";
import { useCreateProject } from "../mutations";
import { projectCreateInputSchema } from "../project-schemas";
import type { CreateProjectInput } from "../types";
import { FIELD_ERROR, REQUIRED_MARK } from "./quote-request-parts";
import { useDialogFocus } from "./use-dialog-focus";

function CreateProjectForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const create = useCreateProject();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateProjectInput>({
    resolver: zodResolver(projectCreateInputSchema),
    defaultValues: { name: "", description: "" },
  });
  const submit = handleSubmit((values) =>
    create.mutate(
      { name: values.name, description: values.description?.trim() || undefined },
      {
        onSuccess: (project) => router.push(STORE_ROUTES.design.project(project.id)),
        // A field the server refused is shown on that field, not only in the Alert.
        onError: (error) => {
          const message = error instanceof ApiError ? error.fieldErrors?.name : undefined;
          if (message) setError("name", { message });
        },
      },
    ),
  );
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Tạo dự án</DialogTitle>
        <DialogDescription>
          Các bản trong một dự án dùng chung ảnh và mẫu chữ, xin báo giá riêng hay chung đều được.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="project-name" className={REQUIRED_MARK}>
          Tên dự án
        </Label>
        <Input
          id="project-name"
          placeholder="Ví dụ: Ly Tết 2027"
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "project-name-error" : undefined}
          {...register("name")}
        />
        {errors.name ? (
          <p id="project-name-error" role="alert" className={FIELD_ERROR}>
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
      {create.isError ? <Alert tone="danger">{describeProjectError(create.error)}</Alert> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={create.isPending}>
          Hủy
        </Button>
        <Button type="submit" disabled={create.isPending || create.isSuccess}>
          {create.isPending ? "Đang tạo..." : "Tạo dự án"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** "Tạo dự án": a name and an optional description; the new project's page opens when it is made. */
export function CreateProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const focus = useDialogFocus();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" {...focus}>
        <CreateProjectForm onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
