"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { STORE_ROUTES } from "@/constants";
import { hasErrorCode } from "@/lib/api/describe-error";

import {
  QUOTE_REQUEST_CHANGED,
  describeQuoteRequestError,
  isCustomerInactive,
  isQuoteRequestClosed,
  isQuoteRequestConflict,
  projectQuoteFieldErrorsOf,
  refusedQuoteDesignIdsOf,
} from "../quote-request-errors";
import { useAddProjectQuoteLines, useEditProjectQuoteRequest } from "../quote-request-mutations";
import { addRowsOf, editRowsOf, formValuesOf, wouldHoldQuote } from "../quote-request-rules";
import { projectQuoteFormSchema } from "../quote-request-schemas";
import type {
  Design,
  DesignProject,
  ProjectQuoteFormValues,
  ProjectQuoteRequest,
  ProjectQuoteRequestInput,
} from "../types";
import { useQuoteRequestReread } from "./use-quote-request-reread";

/** "add": open a request or add designs to the open one; "edit": change the open one's lines. */
export type ProjectQuoteMode = "add" | "edit";

export type ProjectQuoteFormProps = {
  project: Pick<DesignProject, "id" | "name" | "status">;
  mode: ProjectQuoteMode;
  /** The project's designs, in the page's order. */
  designs: readonly Design[];
  /** The project's request still open, as last read. */
  current: ProjectQuoteRequest | null;
};

/** Why a row the BE refused (`details.designIds`) cannot be chosen again. */
const refusalNote = (error: unknown) =>
  hasErrorCode(error, "DESIGN_PROJECT_ARCHIVED")
    ? "Dự án đã đóng: chỉ chọn được bản đã duyệt."
    : "Bản nháp chưa gửi duyệt nên chưa chọn được.";

/**
 * The state of the project quote dialog's form: its rows, what it sends ("add" through
 * `quote-request-lines`, "edit" through `quote-requests` with `requestId` and `version`), and what a
 * refusal does — a field under its field, designs named by `details.designIds` unchecked and locked,
 * a request that moved on read again (`useQuoteRequestReread`).
 */
export function useProjectQuoteForm({ project, mode, designs, current }: ProjectQuoteFormProps) {
  const add = useAddProjectQuoteLines(project.id);
  const edit = useEditProjectQuoteRequest(project.id);
  const ask = mode === "add" ? add : edit;
  const router = useRouter();
  // The open request the dialog started from. An edit sends its `requestId` and `version`; a stale
  // version (409 CONFLICT) moves it to the request as read again.
  const [base, setBase] = useState(current);
  // The designs the BE refused (`details.designIds`), each with why: unchecked and locked.
  const [refusedRows, setRefusedRows] = useState<ReadonlyMap<string, string>>(new Map());
  // An add's rows are fixed once open: a re-read of the page must not shift them under the form.
  const [addRows] = useState(() => addRowsOf(designs, current, project.status));
  const rows = mode === "add" ? addRows : base ? editRowsOf(designs, base, project.status) : [];

  const form = useForm<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>({
    resolver: zodResolver(projectQuoteFormSchema),
    // An add's date starts blank and is sent only when picked: blank keeps the request's own (a
    // past one, or one just changed in another tab), which an add cannot check by a version.
    defaultValues: formValuesOf(rows, mode === "edit" ? base?.desiredDeliveryDate : null),
  });
  const { fields } = useFieldArray({ control: form.control, name: "lines" });
  const typed = useWatch({ control: form.control, name: "lines" });
  const reread = useQuoteRequestReread(project.id, (fresh) => {
    setBase(fresh);
    if (fresh) {
      form.reset(
        formValuesOf(editRowsOf(designs, fresh, project.status), fresh.desiredDeliveryDate),
      );
    }
  });

  const refused = (error: unknown, sent: readonly number[]) => {
    if (mode === "edit" && (isQuoteRequestConflict(error) || isQuoteRequestClosed(error))) {
      void reread.reread(
        isQuoteRequestConflict(error) ? QUOTE_REQUEST_CHANGED : describeQuoteRequestError(error),
      );
      return;
    }
    // A closed project's designs not approved (or drafts never sent) are unchecked and locked.
    const named = refusedQuoteDesignIdsOf(error);
    if (named.length > 0) {
      const note = refusalNote(error);
      setRefusedRows((now) => new Map([...now, ...named.map((id) => [id, note] as const)]));
      rows.forEach((row, index) => {
        if (named.includes(row.designId)) form.setValue(`lines.${index}.chosen`, false);
      });
    }
    const found = projectQuoteFieldErrorsOf(error);
    if (found?.desiredDeliveryDate) {
      form.setError("desiredDeliveryDate", { message: found.desiredDeliveryDate });
    }
    for (const [line, message] of found?.cartons ?? []) {
      const row = sent[line];
      if (row !== undefined) form.setError(`lines.${row}.cartons`, { message });
    }
  };

  const submit = form.handleSubmit((input) => {
    // The form rows of the lines sent, in order: `lines[k]` of a refusal is row `sent[k]`.
    const sent = form.getValues("lines").flatMap((line, index) => (line.chosen ? [index] : []));
    reread.clearNotice();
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

  const error = ask.error;
  const gone = mode === "edit" && !base;
  return {
    ask,
    base,
    rows,
    fields,
    typed,
    refusedRows,
    form,
    reread,
    submit,
    gone,
    /** Said by the re-read's notice, not by the error alert. */
    movedOn: mode === "edit" && (isQuoteRequestConflict(error) || isQuoteRequestClosed(error)),
    /** The refusal is shown under its fields. */
    onFields: error !== null && projectQuoteFieldErrorsOf(error) !== null,
    blocked: isCustomerInactive(error) || gone || reread.holding,
    /** An unapproved design chosen would hold a request ready to quote. */
    holds:
      mode === "add" &&
      rows.some((row, index) => typed[index]?.chosen && wouldHoldQuote(base, row)),
  };
}
