import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { ComponentProps } from "react";

/** What must be written before a card's answer is sent: the change wanted, what to print again. */
export function NoteField({
  id,
  label,
  error,
  ...field
}: ComponentProps<typeof Textarea> & { id: string; label: string; error: string | undefined }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        rows={5}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...field}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-note text-danger-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}
