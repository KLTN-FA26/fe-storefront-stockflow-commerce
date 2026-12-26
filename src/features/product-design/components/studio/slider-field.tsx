"use client";

import { useEffect, useId, useRef } from "react";

import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

let sessions = 0;
/** One id per scrub of a slider: everything dragged in one go is one undo step. */
const nextSession = () => `slider-${++sessions}`;

/**
 * A labelled slider with its value beside the label, `format`ted (default: the number, then
 * `unit`). `onChange` gets every value with the id of the current scrub, which lasts from the
 * first move until the slider is released (a key press is its own scrub). The row is 44 px tall,
 * and the whole of it takes the pointer. `inline`: label, slider and value in one row, for the context bar.
 */
export function SliderField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = "",
  disabled = false,
  inline = false,
}: {
  label: string;
  value: number;
  onChange: (value: number, session: string) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  inline?: boolean;
}) {
  const labelId = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const session = useRef<string | null>(null);
  const text = `${formatNumber(value)} ${unit}`.trimEnd();

  // The shadcn slider cannot label its thumb (the element Radix gives `role="slider"`), so the
  // label and the value as words are set on it here; Radix never sets these two attributes.
  useEffect(() => {
    const thumb = rootRef.current?.querySelector('[role="slider"]');
    thumb?.setAttribute("aria-labelledby", labelId);
    thumb?.setAttribute("aria-valuetext", text);
  }, [labelId, text]);

  const name = (
    <span id={labelId} className="text-ink-secondary text-xs whitespace-nowrap">
      {label}
    </span>
  );
  const shown = (
    <span
      aria-hidden
      className={cn("text-ink-primary tabular-nums", inline ? "min-w-4 text-xs" : "text-sm")}
    >
      {text}
    </span>
  );
  const slider = (
    <Slider
      ref={rootRef}
      value={[value]}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      className={cn("h-11", inline && "w-24")}
      onValueChange={([next]) => {
        if (next === undefined) return;
        session.current ??= nextSession();
        onChange(next, session.current);
      }}
      onValueCommit={() => {
        session.current = null;
      }}
    />
  );
  return inline ? (
    <div className="flex items-center gap-2">
      {name}
      {slider}
      {shown}
    </div>
  ) : (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        {name}
        {shown}
      </div>
      {slider}
    </div>
  );
}
