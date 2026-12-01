"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hasErrorCode } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { cn } from "@/lib/cn";

import {
  describeQuoteRequestError,
  isCustomerInactive,
  isTransientFailure,
  quoteFieldErrorsOf,
} from "../quote-request-errors";
import { useAddProjectQuoteLines } from "../quote-request-mutations";
import { openQuoteRequest, useProjectQuoteRequests } from "../quote-request-queries";
import { mayJoinProjectQuote, wouldHoldQuote } from "../quote-request-rules";
import { quoteRequestFormSchema } from "../quote-request-schemas";
import type {
  Design,
  ProjectQuoteRequest,
  QuoteRequestFormValues,
  QuoteRequestInput,
} from "../types";
import {
  ACTION_BUTTON,
  DIALOG_CONTENT,
  QuoteRequestFields,
  QuoteRequestSent,
} from "./quote-request-parts";

/** The one way a design asks a quote (owner decision 2026-12-01): through its project's request. */
export const ADD_TO_PROJECT_QUOTE = "Thêm vào yêu cầu báo giá của dự án";

type Target = Pick<Design, "id" | "name" | "status"> &
  Partial<Pick<Design, "unitsPerCarton">> & { project: NonNullable<Design["project"]> };

type FormProps = {
  design: Target;
  /** The project's request still open: the design joins it (200), else one opens (201). */
  current: ProjectQuoteRequest | null;
  onClose: () => void;
};

const TITLE = <DialogTitle>{ADD_TO_PROJECT_QUOTE}</DialogTitle>;

/** What the dialog says the ask does: open a request, join the open one, or change this line. */
function whatItDoes({ design, current }: Omit<FormProps, "onClose">, inRequest: boolean) {
  const project = design.project.name;
  if (inRequest) {
    return `${design.name} đã có trong yêu cầu báo giá đang mở của dự án ${project}. Gửi lại sẽ đổi số thùng của bản này; các bản khác giữ nguyên.`;
  }
  if (current) {
    return `Dự án ${project} đang có một yêu cầu chờ Sale báo giá. ${design.name} sẽ được thêm vào yêu cầu đó; các bản khác giữ nguyên.`;
  }
  return `Gửi Sale số thùng và ngày giao bạn mong muốn cho ${design.name}, trong yêu cầu báo giá của dự án ${project}. Sale sẽ liên hệ qua chat để báo giá.`;
}

/** The form, mounted once the project's requests are read: it starts from the open one. */
function AddToProjectQuoteForm({ design, current, onClose }: FormProps) {
  const add = useAddProjectQuoteLines(design.project.id);
  const line = current?.lines.find((asked) => asked.designId === design.id) ?? null;
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<QuoteRequestFormValues, unknown, QuoteRequestInput>({
    resolver: zodResolver(quoteRequestFormSchema),
    // The date starts blank: an add sends one only when the customer picks it, so the open
    // request's date (perhaps past, perhaps just changed in another tab) is kept, not re-sent.
    defaultValues: { cartons: line ? String(line.cartons) : "", desiredDeliveryDate: "" },
  });
  const cartons = useWatch({ control, name: "cartons" });

  const submit = handleSubmit(({ cartons: asked, desiredDeliveryDate }) =>
    add.mutate(
      {
        lines: [{ designId: design.id, cartons: asked }],
        ...(desiredDeliveryDate ? { desiredDeliveryDate } : {}),
      },
      {
        // A field the BE refused is shown on that field (plan §1.2), not only in the alert.
        onError: (error) => {
          const fields = quoteFieldErrorsOf(error);
          if (fields?.cartons) setError("cartons", { message: fields.cartons });
          if (fields?.desiredDeliveryDate) {
            setError("desiredDeliveryDate", { message: fields.desiredDeliveryDate });
          }
        },
      },
    ),
  );

  if (add.isSuccess) {
    return (
      <>
        <DialogHeader>
          {TITLE}
          <DialogDescription>{design.name}</DialogDescription>
        </DialogHeader>
        <QuoteRequestSent updated={!add.data.created} projectId={design.project.id} />
        <DialogFooter className="gap-2">
          <Button type="button" className={ACTION_BUTTON} onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </>
    );
  }

  const error = add.error;
  const onFields = error !== null && quoteFieldErrorsOf(error) !== null;
  // Asking again cannot help: the account, a draft never submitted, a closed project's draft.
  const blocked =
    isCustomerInactive(error) ||
    hasErrorCode(error, "DESIGN_NOT_APPROVED") ||
    hasErrorCode(error, "DESIGN_PROJECT_ARCHIVED");
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        {TITLE}
        <DialogDescription>{whatItDoes({ design, current }, line !== null)}</DialogDescription>
      </DialogHeader>
      {wouldHoldQuote(current, design) ? (
        <Alert tone="warning">
          Mọi bản trong yêu cầu đều đã được duyệt. Nếu thêm bản này, báo giá sẽ chờ bản này được
          duyệt.
        </Alert>
      ) : null}
      <QuoteRequestFields
        register={register}
        control={control}
        errors={errors}
        idPrefix={`quote-${design.id}`}
        disabled={add.isPending}
        unitsPerCarton={design.unitsPerCarton}
        cartons={cartons}
        keptDate={current?.desiredDeliveryDate}
      />
      {error && !onFields ? (
        <div role="alert">
          <Alert tone="danger">{describeQuoteRequestError(error)}</Alert>
        </div>
      ) : null}
      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          className={ACTION_BUTTON}
          disabled={add.isPending}
          onClick={onClose}
        >
          Huỷ
        </Button>
        <Button type="submit" className={ACTION_BUTTON} disabled={add.isPending || blocked}>
          {add.isPending
            ? "Đang gửi..."
            : isTransientFailure(error)
              ? "Thử lại"
              : line
                ? "Cập nhật yêu cầu"
                : "Thêm vào yêu cầu"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Reads the project's requests first: the form starts from the open one and warns from it. */
function AddToProjectQuoteBody({ design, onClose }: Omit<FormProps, "current">) {
  const requests = useProjectQuoteRequests(design.project.id);
  if (requests.isPending) {
    return (
      <>
        <DialogHeader>
          {TITLE}
          <DialogDescription>{design.name}</DialogDescription>
        </DialogHeader>
        <Skeleton className="h-40 w-full rounded-[var(--r-md)]" />
      </>
    );
  }
  // Unread (an error), the ask still adds: the BE keeps every other line whatever the form knew.
  return (
    <AddToProjectQuoteForm
      design={design}
      current={openQuoteRequest(requests.data)}
      onClose={onClose}
    />
  );
}

/**
 * "Thêm vào yêu cầu báo giá của dự án" on one design (owner decision 2026-12-01, BE PR #560): the
 * cartons wished for (a suggestion) and, if any, a delivery date, added to the project's open
 * request or opening one. Sent, it says so and offers "Chat với Sale"; a refusal is worded by the
 * BE, under its field when it names one. Adding a design not yet approved to a request whose every
 * line is approved warns that the quote will wait for it.
 */
export function AddToProjectQuoteDialog({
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
        {open ? (
          <AddToProjectQuoteBody design={design} onClose={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The design can join its project's request, for a customer holding `design-quote-requests:CREATE`:
 * a design in no project has no request to join, so it is offered nothing.
 */
export function useMayAddToProjectQuote(
  design: Pick<Design, "status" | "lastReturn" | "project">,
): design is typeof design & { project: NonNullable<Design["project"]> } {
  const allowed = useHasPermission(PERM.designQuoteRequest);
  return allowed && design.project !== null && mayJoinProjectQuote(design, design.project.status);
}

/** The button and its dialog, where a design is shown alone (the studio's banner). */
export function AddToProjectQuoteButton({
  design,
  className,
}: {
  design: Design;
  className?: string;
}) {
  const offered = useMayAddToProjectQuote(design);
  const [open, setOpen] = useState(false);
  if (!offered) return null;
  return (
    <>
      <Button
        type="button"
        className={cn(ACTION_BUTTON, className)}
        aria-label={`${ADD_TO_PROJECT_QUOTE}: ${design.name}`}
        onClick={() => setOpen(true)}
      >
        {ADD_TO_PROJECT_QUOTE}
      </Button>
      <AddToProjectQuoteDialog design={design} open={open} onOpenChange={setOpen} />
    </>
  );
}
