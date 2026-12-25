"use client";

import { cn } from "@/lib/cn";

const DIGITS = 6;
const digitsOf = (text: string) => text.replace(/\D/g, "").slice(0, DIGITS);

/**
 * Six cells for the code that came by e-mail, drawn from one real field that lies unseen over them: a paste, the code a
 * browser offers and a screen reader meet a plain input. Its caret stays behind the last digit, where the lit cell is.
 */
export function ContractCodeField({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: string;
  onChange: (digits: string) => void;
  error?: string | undefined;
}) {
  return (
    <div className="space-y-1.5">
      <div className="group/code relative w-fit">
        <input
          id={id}
          value={value}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={DIGITS}
          pattern="[0-9]{6}"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(digitsOf(event.target.value))}
          onPaste={(event) => {
            event.preventDefault();
            onChange(digitsOf(event.clipboardData.getData("text")));
          }}
          onSelect={({ currentTarget: field }) => {
            const end = field.value.length;
            const all = field.selectionStart === 0 && field.selectionEnd === end;
            if (!all && field.selectionStart !== end) field.setSelectionRange(end, end);
          }}
          className="absolute inset-0 size-full opacity-0"
        />
        <span aria-hidden="true" className="flex gap-2">
          {Array.from({ length: DIGITS }, (_, place) => (
            <span
              key={place}
              className={cn(
                "text-section border-border-strong bg-bg-subtle grid h-15 w-12 place-items-center rounded-[var(--r-sm)] border font-semibold tabular-nums",
                error && "border-danger",
                place === Math.min(value.length, DIGITS - 1) &&
                  "group-has-[:focus]/code:outline-ink-primary group-has-[:focus]/code:outline-2",
              )}
            >
              {value[place] ?? ""}
            </span>
          ))}
        </span>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-danger-ink text-note">
          {error}
        </p>
      ) : null}
    </div>
  );
}
