"use client";

import { Plus, X } from "lucide-react";

import {
  DESIRED_DATES_LABELS as D,
  MAX_DESIRED_BATCH_COUNT,
  MAX_DESIRED_DELIVERY_DATES,
  MIN_DESIRED_DELIVERY_DATES,
} from "@/constants/desired-delivery-dates";

import { DatePicker } from "@/components/shared/DatePicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { sortedDates } from "../quote-request-date-values";
import { vnToday } from "../quote-request-rules";

import { FIELD_ERROR } from "./quote-request-parts";

import type { ReactNode } from "react";

/** The errors RHF holds for a `string[]` field: the list's own, and one per row. */
export type DatesErrors =
  | {
      message?: string | undefined;
      [index: number]: { message?: string | undefined } | undefined;
    }
  | undefined;

/**
 * "Tôi muốn giao nhiều đợt" (kế hoạch 2 §C): off, the form's one date (`children`); on, a list of
 * 2 to 20 dates, kept ascending as they are picked, the first being batch 1's. Each row shows its
 * own error. Off, "Số đợt giao mong muốn" too (HOP-DONG-API 18/12 §10, optional); on, the count is the
 * dates'. Only a hint to Sales: the official schedule is the contract's.
 */
export function DesiredDatesField({
  idPrefix,
  multiple,
  onMultipleChange,
  dates,
  onDatesChange,
  seed,
  errors,
  batchCount,
  onBatchCountChange,
  batchCountError,
  disabled = false,
  children,
}: {
  idPrefix: string;
  multiple: boolean;
  onMultipleChange: (multiple: boolean) => void;
  dates: readonly string[];
  onDatesChange: (dates: string[]) => void;
  /** The one date picked so far: batch 1 of the list when the switch is turned on. */
  seed: string;
  errors: DatesErrors;
  /** "Số đợt giao mong muốn" as typed; blank for none. */
  batchCount: string;
  onBatchCountChange: (value: string) => void;
  batchCountError?: string | undefined;
  disabled?: boolean;
  children: ReactNode;
}) {
  const switchId = `${idPrefix}-multiple`;
  const set = (index: number, value: string) =>
    onDatesChange(sortedDates(dates.map((date, at) => (at === index ? value : date))));
  return (
    <div className="grid gap-3">
      <div className="flex min-h-11 items-center gap-3">
        <Switch
          id={switchId}
          checked={multiple}
          disabled={disabled}
          onCheckedChange={(on) => {
            onMultipleChange(on);
            if (on && dates.length === 0) onDatesChange(seed ? [seed, ""] : ["", ""]);
          }}
        />
        <Label htmlFor={switchId}>{D.multiple}</Label>
        <Badge variant="outline" className="text-ink-tertiary">
          {D.hint}
        </Badge>
      </div>
      {multiple ? (
        <fieldset className="grid gap-2">
          <legend className="text-ink-primary mb-1 text-sm font-medium">{D.listLegend}</legend>
          <ol className="grid gap-2">
            {dates.map((date, index) => {
              const id = `${idPrefix}-date-${index}`;
              const error = errors?.[index]?.message;
              return (
                <li key={index} className="grid gap-1">
                  <div className="flex items-center gap-2">
                    <Label htmlFor={id} className="w-14 shrink-0 tabular-nums">
                      {D.batch(index + 1)}
                    </Label>
                    <DatePicker
                      id={id}
                      value={date}
                      onChange={(value) => set(index, value)}
                      min={vnToday()}
                      disabled={disabled}
                      className="min-w-0 flex-1"
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `${id}-error` : undefined}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11 shrink-0"
                      aria-label={D.remove(index + 1)}
                      disabled={disabled || dates.length <= MIN_DESIRED_DELIVERY_DATES}
                      onClick={() => onDatesChange(dates.filter((_, at) => at !== index))}
                    >
                      <X aria-hidden />
                    </Button>
                  </div>
                  {error ? (
                    <p id={`${id}-error`} role="alert" className={FIELD_ERROR}>
                      {error}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
          {errors?.message ? (
            <p role="alert" className={FIELD_ERROR}>
              {errors.message}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="min-h-11 justify-self-start"
            disabled={disabled || dates.length >= MAX_DESIRED_DELIVERY_DATES}
            onClick={() => onDatesChange([...dates, ""])}
          >
            <Plus aria-hidden />
            {D.add}
          </Button>
        </fieldset>
      ) : (
        <>
          {children}
          <BatchCountInput
            id={`${idPrefix}-batch-count`}
            value={batchCount}
            onChange={onBatchCountChange}
            error={batchCountError}
            disabled={disabled}
          />
        </>
      )}
    </div>
  );
}

function BatchCountInput({
  id,
  value,
  onChange,
  error,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
  disabled: boolean;
}) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id}>{D.batchCount}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_DESIRED_BATCH_COUNT}
        step={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="min-h-11 max-w-40"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className={FIELD_ERROR}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
