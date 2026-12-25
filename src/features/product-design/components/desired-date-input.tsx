"use client";

import { DatePicker } from "@/components/shared/DatePicker";
import { Label } from "@/components/ui/label";

import { vnToday } from "../quote-request-rules";
import { DESIRED_DATE_LABEL, FIELD_ERROR } from "./quote-request-status";

import type { Ref } from "react";

/** The one day a request asks for. Blank is allowed, and `hint` says what blank keeps. */
export function DesiredDateInput({
  id,
  value,
  onChange,
  onBlur,
  ref,
  hint,
  error,
  disabled,
}: {
  id: string;
  value: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
  ref: Ref<HTMLButtonElement>;
  hint: string | null;
  error: string | undefined;
  disabled: boolean;
}) {
  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={id}>{DESIRED_DATE_LABEL}</Label>
      <DatePicker
        id={id}
        value={value ?? ""}
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
        min={vnToday()}
        clearable
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") ||
          undefined
        }
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-ink-secondary text-note text-pretty">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className={FIELD_ERROR}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
