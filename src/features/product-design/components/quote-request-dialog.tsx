"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { DESIGN_QUOTE_ENTRY_LABELS } from "@/constants/design-quote-entry";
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
import { hasErrorCode } from "@/lib/api/describe-error";
import { useReturnFocus } from "@/hooks/use-return-focus";
import { cn } from "@/lib/cn";

import {
  dateRefusalsOf,
  describeQuoteRequestError,
  isCustomerInactive,
  isTransientFailure,
  quoteFieldErrorsOf,
} from "../quote-request-errors";
import { focusFirstInvalid } from "./focus-invalid";
import { QuotePreparationFields } from "./quote-preparation-fields";
import { useQuotePreparation } from "./use-quote-preparation";
import type { QuotePreparation } from "./use-quote-preparation";
import { useAddProjectQuoteLines } from "../quote-request-mutations";
import { draftQuoteLines, quoteRequestFormSchema } from "../quote-request-schemas";
import { SEPARATE_DESTINATION } from "../quote-options-rules";
import type {
  Design,
  ProjectQuoteRequest,
  QuoteRequestFormValues,
  QuoteRequestInput,
} from "../types";
import {
  ACTION_BUTTON,
  DIALOG_CONTENT_FIXED_FOOTER,
  DIALOG_FIXED_FOOTER,
  DIALOG_FORM,
  DIALOG_SCROLL_BODY,
  QuoteRequestFields,
  QuoteRequestSent,
} from "./quote-request-parts";

/**
 * The one way a design asks a quote (owner decision 2026-12-01): through its project's request. Called as on the
 * project's page and on a design in no project: to the customer it is one and the same thing.
 */
export const ADD_TO_PROJECT_QUOTE = DESIGN_QUOTE_ENTRY_LABELS.cta;

type Target = Pick<Design, "id" | "name" | "status"> &
  Partial<Pick<Design, "unitsPerCarton">> & { project: NonNullable<Design["project"]> };

type FormProps = {
  design: Target;
  /** The project's request still open: the design joins it (200), else one opens (201). */
  current: ProjectQuoteRequest | null;
  preparation: QuotePreparation;
  onClose: () => void;
};

const TITLE = <DialogTitle>{ADD_TO_PROJECT_QUOTE}</DialogTitle>;

/** What the dialog says the ask does: open a request, join the open one, or change this line. */
function whatItDoes(
  { design, current }: Pick<FormProps, "design" | "current">,
  inRequest: boolean,
) {
  const project = design.project.name;
  if (inRequest) {
    return L.existingDesign(design.name, project);
  }
  if (current) {
    return `${design.name} · ${project}`;
  }
  return `${design.name} · ${project}`;
}

/** The form, mounted once the project's requests are read: it starts from the open one. */
function AddToProjectQuoteForm({ design, current, onClose, preparation }: FormProps) {
  const add = useAddProjectQuoteLines(design.project.id);
  const active = preparation.options.data?.openRequest ?? null;
  const line =
    (preparation.options.isSuccess ? active : current)?.lines.find(
      (asked) => asked.designId === design.id,
    ) ?? null;
  const {
    control,
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<QuoteRequestFormValues, unknown, QuoteRequestInput>({
    resolver: (values, context, options) =>
      zodResolver(quoteRequestFormSchema)(
        preparation.destination === SEPARATE_DESTINATION
          ? values
          : {
              ...values,
              desiredDeliveryDate: "",
              multipleDates: false,
              deliveryDates: [],
              desiredBatchCount: "",
            },
        context,
        options,
      ),
    // The date starts blank: an add sends one only when the customer picks it, so the open
    // request's date (perhaps past, perhaps just changed in another tab) is kept, not re-sent.
    defaultValues: {
      cartons: line ? String(line.cartons) : "",
      desiredDeliveryDate: "",
      multipleDates: false,
      deliveryDates: [],
      desiredBatchCount: "",
    },
  });
  const cartons = useWatch({ control, name: "cartons" });

  const submit = handleSubmit(
    async ({ cartons: asked, ...dates }) => {
      if (design.status !== "APPROVED") {
        setError("cartons", { message: L.notApproved });
        return;
      }
      const input = { lines: [{ designId: design.id, cartons: asked }], ...dates };
      const prepared = await preparation.prepare(input);
      if (!prepared) return;
      add.mutate(prepared, {
        onError: (error) => {
          preparation.capture(error, input);
          const fields = quoteFieldErrorsOf(error);
          if (fields?.cartons) setError("cartons", { message: fields.cartons });
          for (const [name, message] of fields
            ? dateRefusalsOf(fields, getValues("multipleDates"))
            : [])
            setError(name, { message });
        },
      });
    },
    (_errors, event) => focusFirstInvalid(event),
  );

  if (preparation.book.isLoading || (!preparation.book.error && preparation.options.isPending))
    return (
      <>
        <DialogHeader>
          {TITLE}
          <DialogDescription>{design.name}</DialogDescription>
        </DialogHeader>
        <Skeleton className="h-40 w-full" />
      </>
    );

  if (add.isSuccess) {
    return (
      <>
        <DialogHeader>
          {TITLE}
          <DialogDescription>{design.name}</DialogDescription>
        </DialogHeader>
        <QuoteRequestSent updated={!add.data.created} request={add.data.request} />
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
  // Ineligible designs and permanent backend refusals cannot be submitted again.
  const blocked =
    design.status !== "APPROVED" ||
    isCustomerInactive(error) ||
    hasErrorCode(error, "DESIGN_NOT_APPROVED") ||
    hasErrorCode(error, "DESIGN_PROJECT_ARCHIVED");
  return (
    <form onSubmit={submit} noValidate className={DIALOG_FORM}>
      <DialogHeader>
        {TITLE}
        <DialogDescription>
          {whatItDoes({ design, current: active }, line !== null)}
        </DialogDescription>
      </DialogHeader>
      <div className={DIALOG_SCROLL_BODY}>
        {design.status !== "APPROVED" ? <Alert tone="warning">{L.notApproved}</Alert> : null}
        <QuoteRequestFields
          register={register}
          control={control}
          errors={errors}
          idPrefix={`quote-${design.id}`}
          disabled={add.isPending}
          unitsPerCarton={design.unitsPerCarton}
          cartons={cartons}
          keptDate={preparation.keptDates(preparation.options.isSuccess ? active : current)}
          showDelivery={preparation.destination === SEPARATE_DESTINATION}
        >
          <QuotePreparationFields
            state={preparation}
            disabled={add.isPending || preparation.checking}
            draft={{ lines: draftQuoteLines([{ designId: design.id, cartons }]) }}
          />
        </QuoteRequestFields>
        {error && !onFields ? (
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
          disabled={add.isPending}
          onClick={onClose}
        >
          Hủy
        </Button>
        <Button
          type="submit"
          className={ACTION_BUTTON}
          disabled={add.isPending || blocked || preparation.blocked}
        >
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

/** Reads the project's requests first: the form starts from the open one. */
function AddToProjectQuoteBody({ design, onClose }: Pick<FormProps, "design" | "onClose">) {
  const preparation = useQuotePreparation(design.project.id, undefined, undefined, {
    allowMerge: true,
  });
  if (preparation.book.isLoading || (!preparation.book.error && preparation.options.isPending)) {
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
  // The address-specific options seed the form; a failed read is retried before any mutation.
  return (
    <AddToProjectQuoteForm
      design={design}
      current={preparation.options.data?.openRequest ?? null}
      preparation={preparation}
      onClose={onClose}
    />
  );
}

/**
 * "Xin báo giá" on one design (owner decision 2026-12-01, BE PR #560): the
 * cartons wished for (a suggestion) and, if any, a delivery date, added to the project's open
 * request or opening one. Sent, it says so and offers "Chat tư vấn"; a refusal is worded by the
 * BE, under its field when it names one. Only approved designs may be sent.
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
  const returnFocus = useReturnFocus();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG_CONTENT_FIXED_FOOTER, "sm:max-w-md")} {...returnFocus}>
        {open ? (
          <AddToProjectQuoteBody design={design} onClose={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
