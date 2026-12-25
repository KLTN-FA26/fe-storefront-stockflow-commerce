import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { Label } from "@/components/ui/label";

/** The ids and ARIA wiring of one input: described by its error, else by the hint the error takes the place of. */
export const fieldA11y = (
  id: string,
  error?: string,
  { hint = false, optional = false }: { hint?: boolean; optional?: boolean } = {},
) => ({
  id,
  "aria-required": optional ? undefined : true,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});

export function FieldError({ id, error }: { id: string; error?: string | undefined }) {
  if (!error) return null;
  return (
    <p id={`${id}-error`} className="text-danger-ink text-note font-medium text-pretty">
      {error}
    </p>
  );
}

/** A labelled input of the lead form, with an optional hint and its error under it. */
export function LeadField({
  id,
  label,
  optional = false,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string | undefined;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={id}>
        {label}
        {optional ? (
          <span className="text-ink-tertiary text-note font-normal">(không bắt buộc)</span>
        ) : null}
      </Label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-ink-tertiary text-note text-balance">
          {hint}
        </p>
      ) : null}
      <FieldError id={id} error={error} />
    </div>
  );
}

/** A titled group of fields: two columns from `sm` up. */
export function LeadFieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
      <legend className="mb-4">
        <h2 className="heading-page-small">{legend}</h2>
      </legend>
      {children}
    </fieldset>
  );
}
