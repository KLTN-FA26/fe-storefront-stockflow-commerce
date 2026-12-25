"use client";

import { useEffect } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";

import { MAX_QUOTE_CARTONS, type KeptDates, type QuoteRow } from "../quote-request-rules";
import { productLine, stateName } from "./design-words";
import { DesiredDateInput } from "./desired-date-input";
import { ProjectDesiredDates } from "./desired-dates-controls";
import { designPanes } from "./project-goods";
import { CartonsInPieces, FIELD_ERROR, sharedDateHint } from "./quote-request-parts";

import type { ProjectQuoteFormValues, ProjectQuoteRequestInput } from "../types";

// The fields of the project quote dialog: a row (`addRowsOf` / `editRowsOf` in
// `quote-request-rules.ts`), a check box and its cartons; and the days the request asks for.

export type QuoteForm = UseFormReturn<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>;

/** The cartons of a row that can be asked for, counted in pieces under the field. */
function Cartons({
  row,
  index,
  form,
  chosen,
  cartons,
  pending,
  first,
}: {
  row: QuoteRow;
  index: number;
  form: QuoteForm;
  chosen: boolean;
  cartons: string | undefined;
  pending: boolean;
  first: boolean;
}) {
  const id = `project-quote-${row.designId}-cartons`;
  useEffect(() => {
    if (first) document.getElementById(id)?.focus();
  }, [first, id]);
  const error = form.formState.errors.lines?.[index]?.cartons?.message;
  return (
    <div className="col-start-3 grid gap-1.5 sm:col-start-4">
      <Label htmlFor={id} className="sm:sr-only">
        Số thùng<span className="sr-only"> của {row.name}</span>
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_QUOTE_CARTONS}
        step={1}
        className="tabular-nums"
        data-first-field={first ? "" : undefined}
        disabled={pending}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [row.unitsPerCarton ? `${id}-pieces` : "", error ? `${id}-error` : ""]
            .filter(Boolean)
            .join(" ") || undefined
        }
        {...form.register(`lines.${index}.cartons`, {
          // Cartons typed for a design ask for that design: no box to tick first.
          onChange: (event: { target: { value: string } }) => {
            if (event.target.value !== "" && !chosen)
              form.setValue(`lines.${index}.chosen`, true, {
                shouldDirty: true,
                shouldValidate: form.formState.isSubmitted,
              });
          },
        })}
      />
      <CartonsInPieces id={`${id}-pieces`} unitsPerCarton={row.unitsPerCarton} cartons={cartons} />
      {error ? (
        <p id={`${id}-error`} role="alert" className={FIELD_ERROR}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** One row: the check box, the design on the ground of its kind, then its cartons or why it cannot be asked for. */
export function QuoteRowItem({
  row,
  index,
  form,
  chosen,
  cartons,
  pending,
  first = false,
  twin,
  note,
}: {
  row: QuoteRow;
  index: number;
  form: QuoteForm;
  /** The row as typed now. */
  chosen: boolean;
  cartons: string | undefined;
  pending: boolean;
  /** The cursor starts in its cartons. */
  first?: boolean;
  /** Another row has the same name: its code tells the two apart. */
  twin: boolean;
  /** Why the row was refused, under its name. */
  note?: string | undefined;
}) {
  const id = `project-quote-${row.designId}-chosen`;
  const { design, customerSku, detail } = row;
  const product = design ? productLine(design) : detail;
  const unapproved = row.status !== "APPROVED";
  return (
    <li className="grid grid-cols-[auto_4rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-4 sm:grid-cols-[auto_4rem_minmax(0,1fr)_10rem]">
      <Controller
        control={form.control}
        name={`lines.${index}.chosen`}
        render={({ field: check }) => (
          <Checkbox
            id={id}
            className="border-border-strong size-5"
            checked={!row.disabled && check.value}
            onCheckedChange={(next) => check.onChange(next === true)}
            disabled={pending || row.disabled}
          />
        )}
      />
      <GoodsPicture
        said={design ? [customerSku, design.product.title, detail] : [row.name]}
        src={design?.previewUrl}
        sizes="64px"
        className={cn(
          "h-16 rounded-[var(--r-sm)]",
          designPanes,
          row.disabled && !unapproved && "opacity-60",
        )}
      />
      <div className="min-w-0">
        <Label htmlFor={id} className="grid cursor-pointer gap-0.5">
          <span className="text-support break-words">{row.name}</span>
          {product ? (
            <span className="text-ink-secondary font-normal text-pretty">{product}</span>
          ) : null}
          {twin && customerSku ? (
            <span className="text-ink-secondary font-normal break-all">{customerSku}</span>
          ) : null}
        </Label>
        {row.returnReason ? <p className="text-note mt-1 text-pretty">{row.returnReason}</p> : null}
        {note ? <p className="text-note text-warning-ink mt-1 text-pretty">{note}</p> : null}
      </div>
      {!row.disabled ? (
        <Cartons {...{ row, index, form, chosen, cartons, pending, first }} />
      ) : note && !unapproved ? null : (
        <p
          className={cn(
            "text-note col-start-3 font-semibold sm:col-start-4",
            row.returned ? "text-warning-ink" : "text-ink-secondary",
          )}
        >
          {unapproved ? stateName(row.status, row.returned) : "Đã yêu cầu"}
        </p>
      )}
    </li>
  );
}

/**
 * The request's delivery date, or one for each delivery. On an add (`hinted`) it starts blank and says what blank keeps
 * (`keptDate`, null when nothing is kept); on an edit it holds the request's dates.
 */
export function ProjectQuoteDateField({
  form,
  disabled,
  keptDate,
  hinted = false,
}: {
  form: QuoteForm;
  disabled: boolean;
  /** What a blank date keeps (`sharedDateHint`); undefined while not known. */
  keptDate?: KeptDates | null | undefined;
  hinted?: boolean;
}) {
  const id = "project-quote-date";
  const { errors } = form.formState;
  return (
    <ProjectDesiredDates control={form.control} errors={errors} idPrefix={id} disabled={disabled}>
      <Controller
        control={form.control}
        name="desiredDeliveryDate"
        render={({ field }) => (
          <DesiredDateInput
            id={id}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            ref={field.ref}
            hint={hinted && keptDate !== undefined ? sharedDateHint(keptDate) : null}
            error={errors.desiredDeliveryDate?.message}
            disabled={disabled}
          />
        )}
      />
    </ProjectDesiredDates>
  );
}
