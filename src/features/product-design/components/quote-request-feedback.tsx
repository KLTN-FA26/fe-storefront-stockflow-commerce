"use client";

import { Controller } from "react-hook-form";
import type { ReactNode } from "react";

import { FLOW_TEXT } from "@/constants/product-design-quote-request-feedback-text";

import { DatePicker } from "@/components/shared/DatePicker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { MAX_QUOTE_CARTONS, vnToday, type KeptDates } from "../quote-request-rules";

import { QuoteDesiredDates } from "./desired-dates-controls";
import { described, CartonsInPieces } from "./quote-request-fields";
import {
  SHARED_DATE_LABEL,
  sharedDateHint,
  REQUIRED_MARK,
  FIELD_ERROR,
} from "./quote-request-status";

import type { QuoteRequestFormValues, QuoteRequestInput } from "../types";
import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";

/**
 * "Số thùng mong muốn" (a whole number, 1 to 1,000,000, only a suggestion: 14 BR-22) and "Ngày giao
 * mong muốn" (optional, not before today in Vietnam). `idPrefix` keeps two forms on a page apart.
 */
export function QuoteRequestFields({
  register,
  control,
  errors,
  idPrefix,
  disabled = false,
  unitsPerCarton,
  cartons,
  keptDate,
  children,
  showDelivery = true,
}: {
  register: UseFormRegister<QuoteRequestFormValues>;
  /** The date is a dd/MM/yyyy picker (SF-UX-3), a controlled field. */
  control: Control<QuoteRequestFormValues, unknown, QuoteRequestInput>;
  errors: FieldErrors<QuoteRequestFormValues>;
  idPrefix: string;
  disabled?: boolean;
  /** The design's carton spec, when known: shown as pieces under the cartons (SF-UX-9). */
  unitsPerCarton?: number | null | undefined;
  /** The cartons as typed, for the live count of pieces. */
  cartons?: string | undefined;
  /** The open request's date, kept when the field is left blank. */
  /** What a blank date keeps (`sharedDateHint`); undefined while not known. */
  keptDate?: KeptDates | null | undefined;
  children?: ReactNode;
  showDelivery?: boolean;
}) {
  const cartonsId = `${idPrefix}-cartons`;
  const dateId = `${idPrefix}-date`;
  const dateHint = keptDate === undefined ? null : sharedDateHint(keptDate);
  const cartonsError = errors.cartons?.message;
  const dateError = errors.desiredDeliveryDate?.message;
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor={cartonsId} className={REQUIRED_MARK}>
          {FLOW_TEXT.quoteRequestFeedbackText1}
        </Label>
        <Input
          id={cartonsId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QUOTE_CARTONS}
          step={1}
          className="min-h-11 tabular-nums"
          disabled={disabled}
          aria-required="true"
          aria-invalid={cartonsError ? true : undefined}
          aria-describedby={
            unitsPerCarton
              ? `${cartonsId}-pieces ${described(cartonsId, cartonsError)}`
              : described(cartonsId, cartonsError)
          }
          {...register("cartons")}
        />
        <CartonsInPieces
          id={`${cartonsId}-pieces`}
          unitsPerCarton={unitsPerCarton}
          cartons={cartons}
        />
        <p id={`${cartonsId}-hint`} className="text-ink-tertiary text-xs">
          {FLOW_TEXT.quoteRequestFeedbackText2}
        </p>
        {cartonsError ? (
          <p id={`${cartonsId}-error`} role="alert" className={FIELD_ERROR}>
            {cartonsError}
          </p>
        ) : null}
      </div>
      {children}
      {showDelivery ? (
        <QuoteDesiredDates
          control={control}
          errors={errors}
          idPrefix={idPrefix}
          disabled={disabled}
        >
          <div className="grid gap-2">
            <Label htmlFor={dateId}>{SHARED_DATE_LABEL}</Label>
            <Controller
              control={control}
              name="desiredDeliveryDate"
              render={({ field }) => (
                <DatePicker
                  id={dateId}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  min={vnToday()}
                  clearable
                  disabled={disabled}
                  aria-invalid={dateError ? true : undefined}
                  aria-describedby={
                    [dateHint ? `${dateId}-hint` : "", dateError ? `${dateId}-error` : ""]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                />
              )}
            />
            {dateHint ? (
              <p id={`${dateId}-hint`} className="text-ink-tertiary text-xs">
                {dateHint}
              </p>
            ) : null}
            {dateError ? (
              <p id={`${dateId}-error`} role="alert" className={FIELD_ERROR}>
                {dateError}
              </p>
            ) : null}
          </div>
        </QuoteDesiredDates>
      ) : null}
    </div>
  );
}
