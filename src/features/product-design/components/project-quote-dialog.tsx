"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";

import { Alert } from "@/components/shared";
import { DatePicker } from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { projectKeys } from "../project-queries";
import {
  QUOTE_REQUEST_CHANGED,
  describeQuoteRequestError,
  isCustomerInactive,
  isQuoteRequestClosed,
  isQuoteRequestConflict,
  isTransientFailure,
  projectQuoteFieldErrorsOf,
  refusedQuoteDesignIdsOf,
} from "../quote-request-errors";
import { useAddProjectQuoteLines, useEditProjectQuoteRequest } from "../quote-request-mutations";
import { openQuoteRequest } from "../quote-request-queries";
import { vnToday, wouldHoldQuote } from "../quote-request-rules";
import { projectQuoteFormSchema } from "../quote-request-schemas";
import type {
  Design,
  DesignProject,
  ProjectQuoteFormValues,
  ProjectQuoteRequest,
  ProjectQuoteRequestInput,
} from "../types";
import { addRowsOf, editRowsOf, formValuesOf, QuoteRowItem } from "./project-quote-rows";
import {
  ACTION_BUTTON,
  DIALOG_CONTENT,
  FIELD_ERROR,
  QuoteRequestSent,
} from "./quote-request-parts";

/** "add": open a request or add designs to the open one; "edit": change the open one's lines. */
export type ProjectQuoteMode = "add" | "edit";

type Props = {
  project: Pick<DesignProject, "id" | "name" | "status">;
  mode: ProjectQuoteMode;
  /** The project's designs, in the page's order. */
  designs: readonly Design[];
  /** The project's request still open, as last read. */
  current: ProjectQuoteRequest | null;
  onClose: () => void;
};

const COPY = {
  add: {
    title: "Yêu cầu báo giá cả dự án",
    more: "Thêm bản vào yêu cầu báo giá",
    legend: "Bản thiết kế",
    send: "Gửi yêu cầu",
    addMore: "Thêm vào yêu cầu",
  },
  edit: {
    title: "Sửa yêu cầu báo giá cả dự án",
    legend: "Các bản trong yêu cầu",
    send: "Cập nhật yêu cầu",
  },
} as const;

function ProjectQuoteForm({ project, mode, designs, current, onClose }: Props) {
  const add = useAddProjectQuoteLines(project.id);
  const edit = useEditProjectQuoteRequest(project.id);
  const ask = mode === "add" ? add : edit;
  const router = useRouter();
  const client = useQueryClient();
  // The open request the dialog started from. An edit sends its `requestId` and `version`; a stale
  // version (409 CONFLICT) moves it to the request as read again.
  const [base, setBase] = useState(current);
  const [notice, setNotice] = useState<string | null>(null);
  // An add's rows are fixed once open: a re-read of the page must not shift them under the form.
  const [addRows] = useState(() => addRowsOf(designs, current, project.status));
  const rows = mode === "add" ? addRows : base ? editRowsOf(designs, base, project.status) : [];

  const { control, register, handleSubmit, getValues, setValue, setError, reset, formState } =
    useForm<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>({
      resolver: zodResolver(projectQuoteFormSchema),
      defaultValues: formValuesOf(rows, base?.desiredDeliveryDate),
    });
  const errors = formState.errors;
  const { fields } = useFieldArray({ control, name: "lines" });
  const typed = useWatch({ control, name: "lines" });

  /** The edit was refused because the request moved on: start again from it as read now. */
  const reread = (message: string) => {
    const fresh = openQuoteRequest(
      client.getQueryData<ProjectQuoteRequest[]>(projectKeys.quoteRequests(project.id)),
    );
    setBase(fresh);
    if (fresh)
      reset(formValuesOf(editRowsOf(designs, fresh, project.status), fresh.desiredDeliveryDate));
    setNotice(message);
  };

  const refused = (error: unknown, sent: readonly number[]) => {
    if (mode === "edit" && (isQuoteRequestConflict(error) || isQuoteRequestClosed(error))) {
      reread(
        isQuoteRequestConflict(error) ? QUOTE_REQUEST_CHANGED : describeQuoteRequestError(error),
      );
      return;
    }
    // A closed project's designs not approved (or drafts never sent) are unchecked (BE PR #560).
    const named = refusedQuoteDesignIdsOf(error);
    rows.forEach((row, index) => {
      if (named.includes(row.designId)) setValue(`lines.${index}.chosen`, false);
    });
    const found = projectQuoteFieldErrorsOf(error);
    if (found?.desiredDeliveryDate) {
      setError("desiredDeliveryDate", { message: found.desiredDeliveryDate });
    }
    for (const [line, message] of found?.cartons ?? []) {
      const row = sent[line];
      if (row !== undefined) setError(`lines.${row}.cartons`, { message });
    }
  };

  const submit = handleSubmit((input) => {
    // The form rows of the lines sent, in order: `lines[k]` of a refusal is row `sent[k]`.
    const sent = getValues("lines").flatMap((line, index) => (line.chosen ? [index] : []));
    setNotice(null);
    const onError = (error: unknown) => refused(error, sent);
    if (mode === "edit") {
      if (!base) return;
      edit.mutate({ ...input, requestId: base.id, version: base.version }, { onError });
      return;
    }
    add.mutate(input, {
      // A new request opens the chat with Sale, where its card is (docs 12 §4.11.34). Push, so Back
      // returns to the project. A changed request keeps the sent screen with its chat link.
      onSuccess: (outcome) => {
        if (outcome.created) router.push(STORE_ROUTES.chat.aboutNow("DESIGN_PROJECT", project.id));
      },
      onError,
    });
  });

  const copy = COPY[mode];
  const title = mode === "add" && base ? COPY.add.more : copy.title;
  if (ask.isSuccess) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{project.name}</DialogDescription>
        </DialogHeader>
        <QuoteRequestSent updated={!ask.data.created} projectId={project.id} />
        <DialogFooter className="gap-2">
          <Button type="button" className={ACTION_BUTTON} onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </>
    );
  }

  const error = ask.error;
  // Said by the notice, once the request is read again.
  const movedOn = mode === "edit" && (isQuoteRequestConflict(error) || isQuoteRequestClosed(error));
  const onFields = error !== null && projectQuoteFieldErrorsOf(error) !== null;
  const gone = mode === "edit" && !base;
  const blocked = isCustomerInactive(error) || gone;
  const listError = errors.lines?.root?.message ?? errors.lines?.message;
  const dateError = errors.desiredDeliveryDate?.message;
  const holds =
    mode === "add" && rows.some((row, index) => typed[index]?.chosen && wouldHoldQuote(base, row));
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {mode === "edit"
            ? "Bỏ chọn bản không cần báo giá nữa, đổi số thùng hoặc ngày giao. Muốn thêm bản, dùng “Thêm bản vào yêu cầu”."
            : base
              ? `Các bản chọn được thêm vào yêu cầu đang mở của ${project.name}; các bản đã có giữ nguyên.`
              : `Chọn các bản của ${project.name}, nhập số thùng mong muốn cho từng bản (chỉ là gợi ý) và một ngày giao chung. Sale lập một báo giá cho cả bộ khi mọi bản đã được duyệt.`}
        </DialogDescription>
      </DialogHeader>
      {notice ? (
        <div role="alert">
          <Alert tone="warning">{notice}</Alert>
        </div>
      ) : null}
      {gone ? null : (
        <>
          {holds ? (
            <Alert tone="warning">
              Mọi bản trong yêu cầu đều đã được duyệt. Nếu thêm bản chưa duyệt, báo giá sẽ chờ bản
              đó được duyệt.
            </Alert>
          ) : null}
          <fieldset
            className="grid gap-2"
            aria-describedby={listError ? "project-quote-lines-error" : undefined}
          >
            <legend className="text-ink-primary mb-1 text-sm font-medium">{copy.legend}</legend>
            <ul className="grid gap-2">
              {fields.map((field, index) => {
                const row = rows[index];
                if (!row) return null;
                return (
                  <QuoteRowItem
                    key={field.id}
                    row={row}
                    index={index}
                    control={control}
                    register={register}
                    errors={errors}
                    chosen={typed[index]?.chosen ?? false}
                    cartons={typed[index]?.cartons}
                    pending={ask.isPending}
                  />
                );
              })}
            </ul>
            {listError ? (
              <p id="project-quote-lines-error" role="alert" className={FIELD_ERROR}>
                {listError}
              </p>
            ) : null}
            <p className="text-ink-tertiary text-xs">
              {project.status === "ACTIVE"
                ? "Số thùng chỉ là gợi ý: Sale sẽ đề xuất số thùng và giá trong báo giá."
                : "Dự án đã đóng nên chỉ chọn được bản đã duyệt. Số thùng chỉ là gợi ý."}
            </p>
          </fieldset>
          <div className="grid gap-2">
            <Label htmlFor="project-quote-date">Ngày giao mong muốn chung (không bắt buộc)</Label>
            <Controller
              control={control}
              name="desiredDeliveryDate"
              render={({ field }) => (
                <DatePicker
                  id="project-quote-date"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  min={vnToday()}
                  clearable
                  disabled={ask.isPending}
                  aria-invalid={dateError ? true : undefined}
                  aria-describedby={dateError ? "project-quote-date-error" : undefined}
                />
              )}
            />
            {dateError ? (
              <p id="project-quote-date-error" role="alert" className={FIELD_ERROR}>
                {dateError}
              </p>
            ) : null}
          </div>
        </>
      )}
      {error && !onFields && !movedOn ? (
        <div role="alert">
          <Alert tone="danger">{describeQuoteRequestError(error)}</Alert>
        </div>
      ) : null}
      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          className={ACTION_BUTTON}
          disabled={ask.isPending}
          onClick={onClose}
        >
          {gone ? "Đóng" : "Huỷ"}
        </Button>
        {gone ? null : (
          <Button type="submit" className={ACTION_BUTTON} disabled={ask.isPending || blocked}>
            {ask.isPending
              ? "Đang gửi..."
              : isTransientFailure(error)
                ? "Thử lại"
                : mode === "add" && base
                  ? COPY.add.addMore
                  : copy.send}
          </Button>
        )}
      </DialogFooter>
    </form>
  );
}

/**
 * The project's quote request (docs 12 §4.11, BE PR #560). "add" (`quote-request-lines`) opens one
 * over the chosen designs, or adds them to the open one, warning when an unapproved design would
 * hold a request ready to quote. "edit" (`quote-requests` with `requestId` and `version`) keeps the
 * chosen lines with their cartons and the date; a stale version re-reads the request and says so.
 * A closed project offers its approved designs only.
 */
export function ProjectQuoteDialog({
  open,
  onOpenChange,
  ...props
}: Omit<Props, "onClose"> & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG_CONTENT, "sm:max-w-lg")}>
        {open ? <ProjectQuoteForm {...props} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
