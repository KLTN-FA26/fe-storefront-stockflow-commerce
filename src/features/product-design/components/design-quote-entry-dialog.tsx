"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { STORE_ROUTES } from "@/constants";
import { DESIGN_QUOTE_ENTRY_LABELS as L } from "@/constants/design-quote-entry";
import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";

import { describeProjectError } from "../errors";
import { useAddDesignToChosenProject, useCreateProject } from "../mutations";
import { projectCreateInputSchema } from "../project-schemas";
import type { Design } from "../types";
import { ProjectChoices } from "./design-quote-project-choices";
import { ACTION_BUTTON, DIALOG_CONTENT, FIELD_ERROR, REQUIRED_MARK } from "./quote-request-parts";

const nameSchema = projectCreateInputSchema.pick({ name: true });

type Target = Pick<Design, "id" | "name">;

/** Pick or make a project, put the design in it, then open that project's quote request. */
function DesignQuoteEntryBody({ design, onClose }: { design: Target; onClose: () => void }) {
  const router = useRouter();
  const join = useAddDesignToChosenProject();
  const create = useCreateProject();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ name: string }>({
    resolver: zodResolver(nameSchema),
    defaultValues: { name: "" },
  });
  const busy = join.isPending || create.isPending || join.isSuccess;
  const joinAndAsk = (projectId: string) =>
    join.mutate(
      { designId: design.id, projectId },
      { onSuccess: () => router.push(STORE_ROUTES.design.projectQuote(projectId)) },
    );
  const submit = handleSubmit(({ name }) =>
    create.mutate({ name }, { onSuccess: (project) => joinAndAsk(project.id) }),
  );
  const failure = join.error ?? create.error;
  return (
    <div className="grid min-h-0 gap-4">
      <DialogHeader>
        <DialogTitle>{L.title}</DialogTitle>
        <DialogDescription>{L.description(design.name)}</DialogDescription>
      </DialogHeader>
      <section aria-label={L.projectsLabel} className="grid gap-2">
        <h3 className="text-ink-primary text-sm font-semibold">{L.projectsLabel}</h3>
        <ProjectChoices
          busy={busy}
          choosing={join.isPending ? (join.variables?.projectId ?? null) : null}
          onChoose={joinAndAsk}
        />
      </section>
      <form noValidate onSubmit={submit} className="border-border-default grid gap-2 border-t pt-4">
        <h3 className="text-ink-primary text-sm font-semibold">{L.newProject}</h3>
        <Label htmlFor={`quote-entry-name-${design.id}`} className={REQUIRED_MARK}>
          {L.newProjectName}
        </Label>
        <Input
          id={`quote-entry-name-${design.id}`}
          className="min-h-11"
          placeholder={L.newProjectPlaceholder}
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `quote-entry-name-${design.id}-error` : undefined}
          disabled={busy}
          {...register("name")}
        />
        {errors.name ? (
          <p id={`quote-entry-name-${design.id}-error`} role="alert" className={FIELD_ERROR}>
            {errors.name.message}
          </p>
        ) : null}
        {failure ? (
          <div role="alert">
            <Alert tone="danger">{describeProjectError(failure)}</Alert>
          </div>
        ) : null}
        <p className="text-ink-tertiary text-xs">{L.next}</p>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            className={ACTION_BUTTON}
            disabled={busy}
            onClick={onClose}
          >
            {L.cancel}
          </Button>
          <Button type="submit" className={ACTION_BUTTON} disabled={busy}>
            {create.isPending ? L.creating : L.create}
          </Button>
        </div>
      </form>
    </div>
  );
}

/**
 * "Xin báo giá" on an approved design in no project (UX round 3, K3): a quote is asked only through
 * a project (BE PR #560), so the customer picks one of their open projects or names a new one; the
 * design joins it and the project's page opens on its quote request (`?ask=quote`).
 */
export function DesignQuoteEntryDialog({
  design,
  open,
  onOpenChange,
}: {
  design: Target;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG_CONTENT, "sm:max-w-md")}>
        {open ? <DesignQuoteEntryBody design={design} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
