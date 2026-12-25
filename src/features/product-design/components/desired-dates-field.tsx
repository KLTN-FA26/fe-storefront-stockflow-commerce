"use client";

import { Plus, X } from "lucide-react";

import {
  DESIRED_DATES_LABELS as D,
  MAX_DESIRED_BATCH_COUNT,
  MAX_DESIRED_DELIVERY_DATES,
  MIN_DESIRED_DELIVERY_DATES,
} from "@/constants/desired-delivery-dates";

import { DatePicker } from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { sortedDates } from "../quote-request-date-values";
import { vnToday } from "../quote-request-rules";
import { FIELD_ERROR } from "./quote-request-status";

import type { ReactNode } from "react";

/** The errors RHF holds for a `string[]` field: the list's own, and one per row. */
export type DatesErrors =
  | {
      message?: string | undefined;
      [index: number]: { message?: string | undefined } | undefined;
    }
  | undefined;

/** One day for each delivery, two to twenty of them, kept ascending as they are picked. */
function DayOfEachDelivery({
  idPrefix,
  dates,
  onDatesChange,
  errors,
  disabled,
}: {
  idPrefix: string;
  dates: readonly string[];
  onDatesChange: (dates: string[]) => void;
  errors: DatesErrors;
  disabled: boolean;
}) {
  const set = (index: number, value: string) =>
    onDatesChange(sortedDates(dates.map((date, at) => (at === index ? value : date))));
  return (
    <fieldset className="grid gap-3">
      <legend className="sr-only">{D.listLegend}</legend>
      <ol className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {dates.map((date, index) => {
          const id = `${idPrefix}-date-${index}`;
          const error = errors?.[index]?.message;
          return (
            <li key={index} className="grid content-start gap-1.5">
              <Label htmlFor={id} className="tabular-nums">
                {D.batch(index + 1)}
              </Label>
              <div className="flex items-center gap-1">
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
  );
}

/**
 * When the goods are wished for (kế hoạch 2 §C): the form's one date (`children`) and, beside it, in how many deliveries
 * (HOP-DONG-API 18/12 §10); or, with the switch on, a day for each of them, the first being delivery 1's, whose count is
 * then the dates'. All of it optional and only a wish: the schedule that binds is the contract's.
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
  /** The number of deliveries as typed; blank for none. */
  batchCount: string;
  onBatchCountChange: (value: string) => void;
  batchCountError?: string | undefined;
  disabled?: boolean;
  children: ReactNode;
}) {
  const switchId = `${idPrefix}-multiple`;
  const titleId = `${idPrefix}-title`;
  return (
    <div role="group" aria-labelledby={titleId} className="grid gap-4">
      <div>
        <p id={titleId} className="text-support font-semibold">
          Thời gian giao <span className="text-ink-secondary font-normal">(không bắt buộc)</span>
        </p>
        <p className="text-note text-ink-secondary">Lịch chính thức nằm trong hợp đồng.</p>
      </div>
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
      </div>
      {multiple ? (
        <DayOfEachDelivery {...{ idPrefix, dates, onDatesChange, errors, disabled }} />
      ) : (
        <div className="grid items-start gap-x-6 gap-y-4 sm:grid-cols-2">
          {children}
          <BatchCountInput
            id={`${idPrefix}-batch-count`}
            value={batchCount}
            onChange={onBatchCountChange}
            error={batchCountError}
            disabled={disabled}
          />
        </div>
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
    <div className="grid content-start gap-2">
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
        className="tabular-nums"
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
