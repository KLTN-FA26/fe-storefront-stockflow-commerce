"use client";

import { Controller } from "react-hook-form";
import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { MAX_QUOTE_CARTONS, type KeptDates } from "../quote-request-rules";

import { DesiredDateInput } from "./desired-date-input";
import { QuoteDesiredDates } from "./desired-dates-controls";
import { described, CartonsInPieces } from "./quote-request-fields";
import { sharedDateHint, REQUIRED_MARK, FIELD_ERROR } from "./quote-request-status";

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
  /** What a blank date keeps (`sharedDateHint`); undefined while not known. */
  keptDate?: KeptDates | null | undefined;
  children?: ReactNode;
  showDelivery?: boolean;
}) {
  const cartonsId = `${idPrefix}-cartons`;
  const dateId = `${idPrefix}-date`;
  const cartonsError = errors.cartons?.message;
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <Label htmlFor={cartonsId} className={REQUIRED_MARK}>
          Số thùng mong muốn
        </Label>
        <Input
          id={cartonsId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QUOTE_CARTONS}
          step={1}
          className="tabular-nums"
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
        <p id={`${cartonsId}-hint`} className="text-ink-secondary text-note">
          Số chính thức nằm trong báo giá.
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
          <Controller
            control={control}
            name="desiredDeliveryDate"
            render={({ field }) => (
              <DesiredDateInput
                id={dateId}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                hint={keptDate === undefined ? null : sharedDateHint(keptDate)}
                error={errors.desiredDeliveryDate?.message}
                disabled={disabled}
              />
            )}
          />
        </QuoteDesiredDates>
      ) : null}
    </div>
  );
}
