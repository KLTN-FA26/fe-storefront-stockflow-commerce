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

function ProjectQuoteForm({ onClose, ...props }: Props) {
  const { project, mode } = props;
  const state = useProjectQuoteForm(props);
  const { ask, base, gone } = state;
  const copy = COPY[mode];
  const title = mode === "add" && base ? COPY.add.more : copy.title;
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
        <DialogDescription>
          {mode === "edit"
            ? "Bỏ chọn bản không cần báo giá nữa, đổi số thùng hoặc ngày giao. Muốn thêm bản, dùng “Thêm bản vào yêu cầu”."
            : base
              ? `Các bản chọn được thêm vào yêu cầu đang mở của ${project.name}; các bản đã có giữ nguyên.`
              : `Chọn các bản của ${project.name}, nhập số thùng mong muốn cho từng bản (chỉ là gợi ý) và một ngày giao chung. Sale lập một báo giá cho cả bộ khi mọi bản đã được duyệt.`}
        </DialogDescription>
      </DialogHeader>
      <div className={DIALOG_SCROLL_BODY}>
        <QuoteRereadNotices reread={state.reread} />
        {gone ? null : (
          <>
            {state.holds ? (
              <Alert tone="warning">
                Mọi bản trong yêu cầu đều đã được duyệt. Nếu thêm bản chưa duyệt, báo giá sẽ chờ bản
                đó được duyệt.
              </Alert>
            ) : null}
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
            {mode === "edit" ? (
              <p className="text-ink-secondary text-sm">{L.editReplacement}</p>
            ) : null}
            <QuotePreparationFields
              state={state.preparation}
              disabled={ask.isPending || state.preparation.checking}
              addressLocked={mode === "edit"}
              draft={{
                lines: draftQuoteLines(
                  state.rows.map((row, index) => ({
                    designId: row.designId,
                    chosen: state.typed[index]?.chosen,
                    cartons: state.typed[index]?.cartons,
                  })),
                ),
              }}
            />
            <ProjectQuoteDateField
              control={state.form.control}
              error={state.form.formState.errors.desiredDeliveryDate?.message}
              disabled={ask.isPending}
              keptDate={mode === "add" ? (base?.desiredDeliveryDate ?? null) : undefined}
            />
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
 * over the chosen designs, or adds them to the open one, warning when an unapproved design would
 * hold a request ready to quote. "edit" (`quote-requests` with `requestId` and `version`) keeps the
 * chosen lines with their cartons and the date; a stale version re-reads the request and says so.
 * A closed project offers its approved designs only.
 */
export function ProjectQuoteDialog({
  open,
  onOpenChange,
  ...props
}: ProjectQuoteFormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG_CONTENT_FIXED_FOOTER, "sm:max-w-lg")}>
        {open ? <ProjectQuoteForm {...props} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
