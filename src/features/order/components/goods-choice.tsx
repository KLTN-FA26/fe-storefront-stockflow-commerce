"use client";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { QuantityStepper } from "@/components/storefront/quantity-stepper";
import { cn } from "@/lib/cn";

import { useId, type ReactNode } from "react";

interface GoodsChoiceProps {
  goods: {
    name: string;
    /** Everything that tells what kind of goods it is (`GoodsPicture`). */
    said: readonly (string | null | undefined)[];
    src: string | null | undefined;
    /** Its picture is still being asked for. */
    pending?: boolean;
  };
  /** What one has to know of the goods before giving a number, a line each. */
  facts: ReactNode;
  /** Why none of it can be chosen; without it, how many are. */
  blocked: ReactNode;
  value: number;
  max?: number;
  onChange: (value: number) => void;
  /** What is counted, and what the number is called where it is only heard. */
  unit: string;
  label: string;
  /** The one step further than one more: all of it, none of it. */
  shortcut?: { text: string; label: string; value: number } | null;
  /** The window is a target too, for the mouse: pressed, it is this many. */
  press?: number;
  /** The number does not stand for itself: a ring marks what is chosen, or what is left out is faded. */
  marked?: "chosen" | "left-out" | null;
  error?: string | undefined;
  /** The id of an error said elsewhere that is about this number too. */
  describedBy?: string | undefined;
  disabled: boolean;
  /** The only goods there are: the words stand beside the window, not under it. */
  wide: boolean;
}

/**
 * Goods in a window of their own and how many of them are meant: the way a customer tells their goods apart is by
 * looking. What cannot be chosen stays in sight, faded, with the reason.
 */
export function GoodsChoice({
  goods: { name, said, src, pending },
  facts,
  blocked,
  value,
  max,
  onChange,
  unit,
  label,
  shortcut,
  press,
  marked,
  error,
  describedBy,
  disabled,
  wide,
}: GoodsChoiceProps) {
  const errorId = useId();
  const wrong = [error ? errorId : null, describedBy].filter(Boolean).join(" ");
  const picture = (
    <GoodsPicture
      said={said}
      src={src}
      pending={pending ?? false}
      sizes={wide ? "(min-width: 64rem) 40vw, 100vw" : "(min-width: 64rem) 26vw, 50vw"}
      className={cn(
        wide ? "h-72" : "h-56",
        "rounded-[var(--r-sm)] transition-opacity",
        blocked ? "opacity-40 grayscale" : marked === "left-out" && "opacity-40",
      )}
    />
  );
  return (
    <li
      className={cn("min-w-0", wide && "sm:grid sm:grid-cols-[2fr_1fr] sm:items-center sm:gap-x-6")}
    >
      {blocked || press === undefined ? (
        picture
      ) : (
        // For the mouse only: the stepper below says and does the same for everybody else.
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          onClick={() => onChange(press)}
          className={cn(
            "m-press block w-full cursor-pointer rounded-[var(--r-sm)] disabled:cursor-default",
            marked === "chosen" && "ring-ink-primary ring-offset-bg-surface ring-2 ring-offset-2",
          )}
        >
          {picture}
        </button>
      )}
      <div className={cn("mt-3", wide && "sm:mt-0")}>
        <p className="text-support font-semibold text-pretty break-words">{name}</p>
        <div className="text-note text-ink-secondary text-pretty tabular-nums">{facts}</div>
        {blocked ? (
          <div className="text-note mt-2 font-semibold">{blocked}</div>
        ) : (
          <fieldset disabled={disabled} className="mt-3 flex flex-wrap items-center gap-x-3">
            <QuantityStepper
              value={value}
              min={0}
              max={max}
              onChange={onChange}
              label={label}
              invalid={Boolean(wrong)}
              describedBy={wrong || undefined}
            />
            <span className="text-note">{unit}</span>
            {shortcut ? (
              <button
                type="button"
                aria-label={shortcut.label}
                onClick={() => onChange(shortcut.value)}
                className="text-note inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4 disabled:cursor-default disabled:opacity-50"
              >
                {shortcut.text}
              </button>
            ) : null}
          </fieldset>
        )}
        {error ? (
          <p id={errorId} className="text-danger-ink text-note mt-2 font-medium">
            {error}
          </p>
        ) : null}
      </div>
    </li>
  );
}

/** Goods side by side, as large as their number lets them be; at most two where something stands beside them. */
export function GoodsChoices({
  count,
  narrow = false,
  children,
}: {
  count: number;
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      className={cn(
        "grid gap-x-3 gap-y-8",
        (narrow || count > 1) && "sm:grid-cols-2",
        !narrow && count > 2 && "lg:grid-cols-3",
      )}
    >
      {children}
    </ul>
  );
}
