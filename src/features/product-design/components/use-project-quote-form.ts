"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/product-design-use-project-quote-form-text";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";

import { hasErrorCode } from "@/lib/api/describe-error";

import {
  QUOTE_REQUEST_CHANGED,
  describeQuoteRequestError,
  isCustomerInactive,
  isQuoteRequestClosed,
  isQuoteRequestConflict,
  dateRefusalsOf,
  projectQuoteFieldErrorsOf,
  refusedQuoteDesignIdsOf,
} from "../quote-request-errors";
import { useAddProjectQuoteLines, useEditProjectQuoteRequest } from "../quote-request-mutations";
import {
  addRowsOf,
  editRowsOf,
  formValuesOf,
  areQuoteLinesApproved,
  onLiveDeal,
  reservedQuoteDesignIds,
} from "../quote-request-rules";
import { projectQuoteFormSchema } from "../quote-request-schemas";
import { SEPARATE_DESTINATION } from "../quote-options-rules";
import { useProjectQuoteRequests } from "../quote-request-queries";

import { focusFirstInvalid } from "./focus-invalid";
import { useQuotePreparation } from "./use-quote-preparation";
import { useQuoteRequestReread } from "./use-quote-request-reread";

import type {
  Design,
  DesignProject,
  ProjectQuoteFormValues,
  ProjectQuoteRequest,
  ProjectQuoteRequestInput,
} from "../types";

/** "add": open a request or add designs to the open one; "edit": change the open one's lines. */
export type ProjectQuoteMode = "add" | "edit";

export type ProjectQuoteFormProps = {
  project: Pick<DesignProject, "id" | "name" | "status">;
  mode: ProjectQuoteMode;
  redirectToChat?: boolean;
  /** Called once an add is accepted, new or changed request alike (the general chat's entry moves on). */
  onSent?: (() => void) | undefined;
  /** The project's designs, in the page's order. */
  designs: readonly Design[];
  /** The project's request still open, as last read. */
  current: ProjectQuoteRequest | null;
  /**
   * The project conversation the form is opened from (chat): an add names it, and BE posts a merge
   * ask's card there (`conversationId`, flow audit §4.3). Absent elsewhere.
   */
  conversationId?: string | undefined;
  /**
   * "Đặt lại" (HOP-DONG-API-B §B6): an add that starts from an old order - these designs chosen with their cartons,
   * that address and that number of deliveries. Everything stays editable; a design that cannot join is left out.
   */
  prefill?: QuotePrefill | undefined;
};

export type QuotePrefill = {
  lines: readonly { designId: string; cartons: number }[];
  deliveryAddressId?: string | null | undefined;
  desiredBatchCount?: number | null | undefined;
};

/** Why a row the BE refused (`details.designIds`) cannot be chosen again. */
const refusalNote = (error: unknown) =>
  hasErrorCode(error, "DESIGN_PROJECT_ARCHIVED")
    ? FLOW_TEXT.useProjectQuoteFormText1
    : FLOW_TEXT.useProjectQuoteFormText2;

/**
 * The state of the project quote dialog's form: its rows, what it sends ("add" through
 * `quote-request-lines`, "edit" through `quote-requests` with `requestId` and `version`), and what a
 * refusal does — a field under its field, designs named by `details.designIds` unchecked and locked,
 * a request that moved on read again (`useQuoteRequestReread`).
 */
export function useProjectQuoteForm({
  project,
  mode,
  designs,
  current,
  redirectToChat = true,
  onSent,
  conversationId,
  prefill,
}: ProjectQuoteFormProps) {
  const add = useAddProjectQuoteLines(project.id);
  const edit = useEditProjectQuoteRequest(project.id);
  const ask = mode === "add" ? add : edit;
  const router = useRouter();

  // The open request the dialog started from. An edit sends its `requestId` and `version`; a stale
  // version (409 CONFLICT) moves it to the request as read again.
  const [base, setBase] = useState(current);
  const preparation = useQuotePreparation(
    project.id,
    mode === "edit" ? base?.deliveryAddressId : (prefill?.deliveryAddressId ?? undefined),
    mode === "edit" ? (base ?? undefined) : undefined,
    { allowMerge: mode === "add" },
  );
  // The designs the BE refused (`details.designIds`), each with why: unchecked and locked.
  const [refusedRows, setRefusedRows] = useState<ReadonlyMap<string, string>>(new Map());
  // An add's rows are fixed once open: a re-read of the page must not shift them under the form.
  const [addRows] = useState(() => {
    const listed = addRowsOf(designs, current, project.status);
    if (!prefill) return listed;
    return listed.map((row) => {
      const line = prefill.lines.find((candidate) => candidate.designId === row.designId);
      return line && !row.disabled
        ? { ...row, chosen: true, cartons: String(line.cartons) }
        : { ...row, chosen: false };
    });
  });
  const requests = useProjectQuoteRequests(project.id);
  const reserved = reservedQuoteDesignIds(requests.data);
  const rows =
    mode === "add"
      ? addRows.map((row) => ({
          ...row,
          disabled:
            row.disabled ||
            reserved.has(row.designId) ||
            !!preparation.options.data?.designs.some(
              (design) => design.designId === row.designId && onLiveDeal(design.alreadyOn),
            ),
        }))
      : base
        ? editRowsOf(designs, base, project.status)
        : [];

  const separate = preparation.destination === SEPARATE_DESTINATION;
  const form = useForm<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>({
    // Hidden delivery fields must neither block a merge nor reach the API.
    resolver: (values, context, options) =>
      zodResolver(projectQuoteFormSchema)(
        {
          ...values,
          ...(!separate
            ? {
                multipleDates: false,
                desiredDeliveryDate: "",
                deliveryDates: [],
                desiredBatchCount: "",
              }
            : {}),
          lines: values.lines.map((line, index) => ({
            ...line,
            chosen: line.chosen && !rows[index]?.disabled,
          })),
        },
        context,
        options,
      ),
    // An add's date starts blank and is sent only when picked: blank keeps the request's own (a
    // past one, or one just changed in another tab), which an add cannot check by a version.
    defaultValues: formValuesOf(
      rows,
      mode === "edit"
        ? base
        : prefill?.desiredBatchCount
          ? {
              desiredDeliveryDate: null,
              desiredDeliveryDates: null,
              desiredBatchCount: prefill.desiredBatchCount,
            }
          : null,
    ),
  });
  const { fields } = useFieldArray({ control: form.control, name: "lines" });
  const typed = useWatch({ control: form.control, name: "lines" });
  const reread = useQuoteRequestReread(project.id, (fresh) => {
    setBase(fresh);
    if (fresh) {
      form.reset(formValuesOf(editRowsOf(designs, fresh, project.status), fresh));
    }
  });

  const refused = (error: unknown, sent: readonly number[]) => {
    if (mode === "edit" && (isQuoteRequestConflict(error) || isQuoteRequestClosed(error))) {
      void reread.reread(
        isQuoteRequestConflict(error) ? QUOTE_REQUEST_CHANGED : describeQuoteRequestError(error),
      );
      return;
    }
    // Designs the backend refuses are unchecked and locked.
    const named = refusedQuoteDesignIdsOf(error);
    if (named.length > 0) {
      const note = refusalNote(error);
      setRefusedRows((now) => new Map([...now, ...named.map((id) => [id, note] as const)]));
      rows.forEach((row, index) => {
        if (named.includes(row.designId)) form.setValue(`lines.${index}.chosen`, false);
      });
    }
    const found = projectQuoteFieldErrorsOf(error);
    for (const [name, message] of found
      ? dateRefusalsOf(found, form.getValues("multipleDates"))
      : []) {
      form.setError(name, { message });
    }
    for (const [line, message] of found?.cartons ?? []) {
      const row = sent[line];
      if (row !== undefined) form.setError(`lines.${row}.cartons`, { message });
    }
  };

  const submit = form.handleSubmit(
    async (rawInput) => {
      if (
        !areQuoteLinesApproved(rawInput.lines, designs) ||
        rawInput.lines.some(
          (line) => !rows.some((row) => row.designId === line.designId && !row.disabled),
        )
      ) {
        form.setError("lines", { message: L.notApproved });
        return;
      }
      const input = await preparation.prepare(rawInput);
      if (!input) return;
      // The form rows of the lines sent, in order: `lines[k]` of a refusal is row `sent[k]`.
      const sent = rawInput.lines.map((line) =>
        rows.findIndex((row) => row.designId === line.designId),
      );
      reread.clearNotice();
      const onError = (error: unknown) => {
        preparation.capture(error, rawInput);
        refused(error, sent);
      };
      if (mode === "edit") {
        if (!base) return;
        edit.mutate({ ...input, requestId: base.id, version: base.version }, { onError });
        return;
      }
      add.mutate(conversationId ? { ...input, conversationId } : input, {
        // A new request opens the chat with Sale, where its card is (docs 12 §4.11.34). Push, so Back
        // returns to the project. A changed request keeps the sent screen with its chat link.
        onSuccess: (outcome) => {
          if (outcome.created && redirectToChat)
            router.push(STORE_ROUTES.chat.aboutNow("DESIGN_PROJECT", project.id));
          onSent?.();
        },
        onError,
      });
    },
    (_errors, event) => focusFirstInvalid(event),
  );

  const error = ask.error;
  const gone = mode === "edit" && !base;
  return {
    ask,
    separate,
    preparation,
    base: mode === "add" ? (preparation.options.data?.openRequest ?? null) : base,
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
    blocked:
      !typed.some((line, index) => line.chosen && !rows[index]?.disabled) ||
      isCustomerInactive(error) ||
      gone ||
      reread.holding ||
      preparation.blocked,
  };
}
