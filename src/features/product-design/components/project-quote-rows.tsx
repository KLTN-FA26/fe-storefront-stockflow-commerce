"use client";

import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";

import { DatePicker } from "@/components/shared/DatePicker";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { MAX_QUOTE_CARTONS, vnToday, type KeptDates, type QuoteRow } from "../quote-request-rules";
import type { ProjectQuoteFormValues, ProjectQuoteRequestInput } from "../types";
import { DesignStatusBadge } from "./design-status-badge";
import { DesignImage } from "./design-image";
import { ProjectDesiredDates } from "./desired-dates-controls";
import {
  CartonsInPieces,
  FIELD_ERROR,
  SHARED_DATE_LABEL,
  sharedDateHint,
} from "./quote-request-parts";

// The fields of the project quote dialog: a row (`addRowsOf` / `editRowsOf` in
// `quote-request-rules.ts`), a check box and its cartons; and the request's one date.

/** One row: the check box with the design's name, its status unless approved, then its cartons. */
export function QuoteRowItem({
  row,
  index,
  control,
  register,
  errors,
  chosen,
  cartons,
  pending,
  note,
}: {
  row: QuoteRow;
  index: number;
  control: Control<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>;
  register: UseFormRegister<ProjectQuoteFormValues>;
  errors: FieldErrors<ProjectQuoteFormValues>;
  /** The row as typed now. */
  chosen: boolean;
  cartons: string | undefined;
  pending: boolean;
  /** Why the row cannot be chosen (the BE refused it), under its name. */
  note?: string | undefined;
}) {
  const rowId = `project-quote-${row.designId}`;
  const cartonsError = errors.lines?.[index]?.cartons?.message;
  return (
    <li className="border-border-default grid gap-2 rounded-[var(--r-md)] border p-3">
      <div className="flex min-h-11 items-center gap-3">
        <Controller
          control={control}
          name={`lines.${index}.chosen`}
          render={({ field: check }) => (
            <Checkbox
              id={`${rowId}-chosen`}
              checked={!row.disabled && check.value}
              onCheckedChange={(next) => check.onChange(next === true)}
              disabled={pending || row.disabled}
            />
          )}
        />
        {row.design ? (
          <div className="bg-bg-subtle relative size-12 shrink-0 overflow-hidden rounded-[var(--r-sm)]">
            <DesignImage design={row.design} alt={row.name} sizes="3rem" compact />
          </div>
        ) : null}
        <Label htmlFor={`${rowId}-chosen`} className="grid min-w-0 flex-1 cursor-pointer gap-1">
          <span className="text-ink-primary block truncate">{row.name}</span>
          {row.customerSku ? (
            <span className="text-ink-secondary font-mono text-xs font-normal break-all">
              {row.customerSku}
            </span>
          ) : null}
          {row.detail ? (
            <span
              className="text-ink-tertiary block truncate text-xs font-normal"
              title={row.detail}
            >
              {row.detail}
            </span>
          ) : null}
        </Label>
        {row.status === "APPROVED" ? null : (
          <DesignStatusBadge status={row.status} returned={row.returned} className="shrink-0" />
        )}
      </div>
      {note ? <p className="text-ink-tertiary text-xs">{note}</p> : null}
      {row.returnReason ? (
        <p className="text-ink-secondary text-sm">Lý do trả lại: {row.returnReason}</p>
      ) : null}
      {chosen ? (
        <div className="grid gap-1">
          <Label htmlFor={`${rowId}-cartons`} className="text-sm">
            Số thùng mong muốn
          </Label>
          <Input
            id={`${rowId}-cartons`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QUOTE_CARTONS}
            step={1}
            className="min-h-11 tabular-nums"
            disabled={pending}
            aria-invalid={cartonsError ? true : undefined}
            aria-describedby={
              [
                row.unitsPerCarton ? `${rowId}-cartons-pieces` : "",
                cartonsError ? `${rowId}-cartons-error` : "",
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            {...register(`lines.${index}.cartons`)}
          />
          <CartonsInPieces
            id={`${rowId}-cartons-pieces`}
            unitsPerCarton={row.unitsPerCarton}
            cartons={cartons}
          />
          {cartonsError ? (
            <p id={`${rowId}-cartons-error`} role="alert" className={FIELD_ERROR}>
              {cartonsError}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * The request's delivery date, or several with "Tôi muốn giao nhiều đợt". On an add (`hinted`) it
 * starts blank and says what blank keeps (`keptDate`, null when nothing is kept); on an edit it holds
 * the request's dates.
 */
export function ProjectQuoteDateField({
  control,
  errors,
  disabled,
  keptDate,
  hinted = false,
}: {
  control: Control<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>;
  /** The form's errors: the one date's, or those of the list of dates (kế hoạch 2 §C). */
  errors: FieldErrors<ProjectQuoteFormValues>;
  disabled: boolean;
  /** What a blank date keeps (`sharedDateHint`); undefined while not known. */
  keptDate?: KeptDates | null | undefined;
  hinted?: boolean;
}) {
  const id = "project-quote-date";
  const error = errors.desiredDeliveryDate?.message;
  const hint = hinted && keptDate !== undefined ? sharedDateHint(keptDate) : null;
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <ProjectDesiredDates control={control} errors={errors} idPrefix={id} disabled={disabled}>
      <div className="grid gap-2">
        <Label htmlFor={id}>{SHARED_DATE_LABEL}</Label>
        <Controller
          control={control}
          name="desiredDeliveryDate"
          render={({ field }) => (
            <DatePicker
              id={id}
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              min={vnToday()}
              clearable
              disabled={disabled}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy || undefined}
            />
          )}
        />
        {hint ? (
          <p id={`${id}-hint`} className="text-ink-tertiary text-xs">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p id={`${id}-error`} role="alert" className={FIELD_ERROR}>
            {error}
          </p>
        ) : null}
      </div>
    </ProjectDesiredDates>
  );
}
