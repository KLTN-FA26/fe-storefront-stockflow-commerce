"use client";

import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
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
import { useReturnFocus } from "@/hooks/use-return-focus";
import { cn } from "@/lib/cn";

import { describeQuoteRequestError, isTransientFailure } from "../quote-request-errors";
import { draftQuoteLines } from "../quote-request-schemas";
import { QuotePreparationFields } from "./quote-preparation-fields";
import { QuoteRowList } from "./project-quote-row-list";
import { ProjectQuoteDateField } from "./project-quote-rows";
import {
  ACTION_BUTTON,
  DIALOG_CONTENT_FIXED_FOOTER,
  DIALOG_FIXED_FOOTER,
  DIALOG_FORM,
  DIALOG_SCROLL_BODY,
  QuoteRequestSent,
} from "./quote-request-parts";
import { QuoteRereadNotices } from "./quote-reread-notices";
import { useProjectQuoteForm, type ProjectQuoteFormProps } from "./use-project-quote-form";

export type { ProjectQuoteMode } from "./use-project-quote-form";

type Props = ProjectQuoteFormProps & { onClose: () => void };

const COPY = {
  add: {
    title: L.askQuote,
    legend: "Bản thiết kế",
    send: "Gửi yêu cầu",
    addMore: "Thêm vào yêu cầu",
  },
  edit: {
    title: L.editRequest,
    legend: "Các bản trong yêu cầu",
    send: "Cập nhật yêu cầu",
  },
} as const;

function ProjectQuoteForm({ onClose, ...props }: Props) {
  const { project, mode } = props;
  const state = useProjectQuoteForm(props);
  const { ask, base, gone } = state;
  const copy = COPY[mode];
  const title = copy.title;
  if (
    state.preparation.book.isLoading ||
    (!state.preparation.book.error && state.preparation.options.isPending)
  )
    return (
      <>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{project.name}</DialogDescription>
        </DialogHeader>
        <Skeleton className="h-40 w-full" />
      </>
    );
  if (ask.isSuccess) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{project.name}</DialogDescription>
        </DialogHeader>
        <QuoteRequestSent
          updated={!ask.data.created}
          projectId={project.id}
          merge={ask.data.request.merge}
        />
        <DialogFooter className="gap-2">
          <Button type="button" className={ACTION_BUTTON} onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </>
    );
  }

  const error = ask.error;
  return (
    <form onSubmit={state.submit} noValidate className={DIALOG_FORM}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{project.name}</DialogDescription>
      </DialogHeader>
      <div className={DIALOG_SCROLL_BODY}>
        <QuoteRereadNotices reread={state.reread} />
        {gone ? null : (
          <>
            <QuoteRowList
              legend={copy.legend}
              projectStatus={project.status}
              rows={state.rows}
              fields={state.fields}
              typed={state.typed}
              refusedRows={state.refusedRows}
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
                control={state.form.control}
                errors={state.form.formState.errors}
                disabled={ask.isPending}
                keptDate={mode === "add" ? state.preparation.keptDates(base) : undefined}
                hinted={mode === "add"}
              />
            ) : null}
          </>
        )}
        {error && !state.onFields && !state.movedOn ? (
          <div role="alert">
            <Alert tone="danger">{describeQuoteRequestError(error)}</Alert>
          </div>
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
          {gone ? "Đóng" : "Huỷ"}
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
  const returnFocus = useReturnFocus();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG_CONTENT_FIXED_FOOTER, "sm:max-w-lg")} {...returnFocus}>
        {open ? <ProjectQuoteForm {...props} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
