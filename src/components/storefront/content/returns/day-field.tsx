"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";

import { isNear, readDay, shift, type Day } from "./days";

const STEPS: Readonly<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1 };
const button = "m-press grid w-11 place-items-center";

/**
 * The day the goods came, typed as it is written here (the browser's own date field would show an English visitor
 * month before day) or a day at a time. What cannot be such a day changes nothing: it stays where it was typed, and the
 * field says how a day is written.
 */
export function DayField({
  day,
  now,
  onChange,
}: {
  day: Day;
  now: Day;
  onChange: (day: Day) => void;
}) {
  const { field } = RETURNS.deadline;
  const id = useId();
  const [typing, setTyping] = useState<string | null>(null);
  const [unread, setUnread] = useState(false);

  const step = (by: number) => {
    const next = shift(day, by);
    setTyping(null);
    setUnread(false);
    if (isNear(next, now)) onChange(next);
  };
  const type = (text: string) => {
    setTyping(text);
    setUnread(false);
    const read = readDay(text);
    if (read && isNear(read, now)) onChange(read);
  };
  /** Done typing: a day that was taken is shown as the others are; nothing at all brings the last one back. */
  const settle = () => {
    if (typing === null) return;
    const read = readDay(typing);
    if ((read && isNear(read, now)) || !typing.trim()) setTyping(null);
    else setUnread(true);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const by = STEPS[event.key];
    if (by) {
      event.preventDefault();
      step(by);
    } else if (event.key === "Enter") settle();
  };

  return (
    <div className="relative flex items-center justify-between gap-x-3">
      <label htmlFor={id} className="text-support font-semibold whitespace-nowrap">
        {field.label}
      </label>
      <div className="border-ink-primary flex h-11 rounded-[var(--r-sm)] border">
        <button type="button" aria-label={field.before} className={button} onClick={() => step(-1)}>
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={typing ?? formatDate(day)}
          onChange={(event) => type(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={settle}
          aria-invalid={unread || undefined}
          aria-describedby={unread ? `${id}-unread` : undefined}
          className={cn(
            "text-support w-[7rem] bg-transparent text-center font-semibold tabular-nums",
            unread && "underline decoration-2 underline-offset-4",
          )}
        />
        <button type="button" aria-label={field.after} className={button} onClick={() => step(1)}>
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
      <p
        id={`${id}-unread`}
        role="status"
        className="text-note absolute top-full right-0 mt-1 font-semibold whitespace-nowrap"
      >
        {unread ? field.unread(formatDate(now)) : null}
      </p>
    </div>
  );
}
