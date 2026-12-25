"use client";

import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/cn";

import { describeQuoteRequestError, isTransientFailure } from "../quote-request-errors";
import { draftQuoteLines } from "../quote-request-schemas";
import { QuoteAllAsked } from "./quote-all-asked";
import { QuotePreparationFields } from "./quote-preparation-fields";
import { QuoteRowList } from "./project-quote-row-list";
import { ProjectQuoteDateField } from "./project-quote-rows";
import {
  ACTION_BUTTON,
  DIALOG_CONTENT_FIXED_FOOTER,
  DIALOG_FIXED_FOOTER,
  DIALOG_FORM,
  DIALOG_SCROLL_BODY,
  FIELD_ERROR,
  QuoteRequestSent,
} from "./quote-request-parts";
import { QuoteRereadNotices } from "./quote-reread-notices";
import { useDialogFocus } from "./use-dialog-focus";
import { useProjectQuoteForm, type ProjectQuoteFormProps } from "./use-project-quote-form";

export type { ProjectQuoteMode } from "./use-project-quote-form";

type Props = ProjectQuoteFormProps & { onClose: () => void };

const COPY = {
  add: {
    title: L.askQuote,
    legend: "Chọn bản thiết kế",
    send: "Gửi yêu cầu",
    addMore: "Thêm vào yêu cầu",
  },
  edit: {
    title: L.editRequest,
    legend: "Các bản trong yêu cầu",
    send: "Cập nhật yêu cầu",
  },
} as const;

/** The form's shape while the addresses and what is asked already are read: nothing jumps when they come. */
function FormSkeleton({ rows }: { rows: number }) {
  const block = "bg-bg-muted rounded-[var(--r-sm)]";
  return (
    <div
      role="status"
      aria-label="Đang tải yêu cầu báo giá"
      className="grid animate-pulse gap-4 motion-reduce:animate-none"
    >
      {Array.from({ length: Math.min(Math.max(rows, 1), 4) }, (_, index) => (
        <div key={index} className="flex items-center gap-4">
          <div className={`${block} size-16`} />
          <div className={`${block} h-6 flex-1`} />
          <div className={`${block} h-12 w-40`} />
        </div>
      ))}
      <div className={`${block} mt-3 h-12`} />
      <div className={`${block} h-12 w-1/2`} />
    </div>
  );
}

function ProjectQuoteForm({ onClose, ...props }: Props) {
  const { project, mode } = props;
  const state = useProjectQuoteForm(props);
  const { ask, base, gone } = state;
  const copy = COPY[mode];
  const title = copy.title;
  const head = (
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{project.name}</DialogDescription>
    </DialogHeader>
  );
  if (
    state.reading ||
    state.preparation.book.isLoading ||
    (!state.preparation.book.error && state.preparation.options.isPending)
  )
    return (
      <>
        {head}
        <FormSkeleton rows={state.rows.length} />
      </>
    );
  if (ask.isSuccess) {
    return (
      <>
        {head}
        <QuoteRequestSent
          updated={!ask.data.created}
          projectId={project.id}
          merge={ask.data.request.merge}
        />
        <DialogFooter className="gap-3">
          <Button type="button" className={ACTION_BUTTON} onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (state.allAsked)
    return (
      <>
        {head}
        <QuoteAllAsked projectId={project.id} onClose={onClose} />
      </>
    );

  const error = ask.error;
  return (
    <form onSubmit={state.submit} noValidate className={DIALOG_FORM}>
      {head}
      <div className={cn(DIALOG_SCROLL_BODY, "border-border-default gap-7 border-b pb-6")}>
        <QuoteRereadNotices reread={state.reread} />
        {gone ? null : (
          <>
            <QuoteRowList
              legend={copy.legend}
              rows={state.rows}
              fields={state.fields}
              typed={state.typed}
              refusedRows={state.refusedRows}
              folded={mode === "add"}
              only={state.only}
              unapproved={
                mode === "add"
                  ? props.designs.filter((design) => design.status !== "APPROVED").length
                  : 0
              }
              form={state.form}
              pending={ask.isPending}
            />
            <QuotePreparationFields
              state={state.preparation}
              disabled={ask.isPending || state.preparation.checking}
              addressLocked={mode === "edit"}
              draft={{
                lines: draftQuoteLines(
                  state.rows.map((row, index) => ({
                    designId: row.designId,
                    chosen: !row.disabled && state.typed[index]?.chosen === true,
                    cartons: state.typed[index]?.cartons,
                  })),
                ),
              }}
            />
            {state.separate ? (
              <ProjectQuoteDateField
                form={state.form}
                disabled={ask.isPending}
                keptDate={mode === "add" ? state.preparation.keptDates(base) : undefined}
                hinted={mode === "add"}
              />
            ) : null}
          </>
        )}
        {error && !state.onFields && !state.movedOn ? (
          <p role="alert" className={FIELD_ERROR}>
            {describeQuoteRequestError(error)}
          </p>
        ) : null}
      </div>
      <DialogFooter className={DIALOG_FIXED_FOOTER}>
        <Button
          type="button"
          variant="outline"
          className={ACTION_BUTTON}
          disabled={ask.isPending}
          onClick={onClose}
        >
          {gone ? "Đóng" : "Hủy"}
        </Button>
        {gone ? null : (
          <Button type="submit" className={ACTION_BUTTON} disabled={ask.isPending || state.blocked}>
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
 * over approved designs, or adds them to the open one. "edit" (`quote-requests` with `requestId`
 * and `version`) keeps the chosen approved lines with their cartons and the date; a stale version
 * re-reads the request and says so.
 */
export function ProjectQuoteDialog({
  open,
  onOpenChange,
  ...props
}: ProjectQuoteFormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const focus = useDialogFocus({ waiting: true });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG_CONTENT_FIXED_FOOTER, "sm:max-w-2xl")} {...focus}>
        {open ? <ProjectQuoteForm {...props} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
