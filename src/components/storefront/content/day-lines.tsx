import { cn } from "@/lib/cn";

import { RichText } from "./rich-text";

import type { ContentBlock } from "@/content/types";

type Block<K extends ContentBlock["kind"]> = Extract<ContentBlock, { kind: K }>;

/** The days of a term, the last of them, on which it runs out, in full ink. */
function Days({ days, className }: { days: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex gap-[3px]", className)}>
      {Array.from({ length: days }, (_, index) => (
        <span
          key={index}
          className={cn("min-w-0 flex-1", index === days - 1 ? "bg-accent" : "bg-accent/45")}
        />
      ))}
    </span>
  );
}

/** "7 ngày", its figure as large as the drawing it belongs to. */
function DayCount({ days, className }: { days: number; className?: string }) {
  return (
    <span className={cn("heading-page text-accent whitespace-nowrap tabular-nums", className)}>
      {days}
      <span className="text-section">{"\u00a0"}ngày</span>
    </span>
  );
}

/** Terms that each start from an event of their own: one under the other, so that their lengths can be compared. */
export function DayRows({ items }: Pick<Block<"days">, "items">) {
  return (
    <ul className="border-border-default border-t">
      {items.map(({ days, label, note }) => (
        <li
          key={label}
          className="border-border-default grid grid-cols-9 items-center gap-x-6 border-b py-5"
        >
          <div className="col-span-4">
            <p className="text-sub font-semibold">{label}</p>
            {note ? (
              <p className="text-support text-ink-secondary mt-0.5 text-pretty">
                <RichText text={note} />
              </p>
            ) : null}
          </div>
          <p className="col-span-5 flex items-center gap-x-5">
            <span style={{ width: `calc(${days} * 1.6 * var(--u))` }}>
              <Days days={days} className="h-[calc(2.5*var(--u))]" />
            </span>
            <DayCount
              days={days}
              className="text-[length:calc(3.25*var(--u))] leading-[calc(3.5*var(--u))]"
            />
          </p>
        </li>
      ))}
    </ul>
  );
}

/** What stands to the right of the last mark, in units: its own words need the room. */
const LAST = 11;

/**
 * Days before and after one day. The line is drawn to scale, thin while there is time and heavy once the day has
 * passed; that day itself is the leaf of a calendar standing on it.
 */
export function ReminderLine({ day, marks }: Omit<Block<"reminders">, "kind">) {
  const first = Math.min(...marks.map((mark) => mark.at));
  const last = Math.max(...marks.map((mark) => mark.at));
  const place = (at: number) =>
    `calc(${(at - first) / (last - first)} * (100% - ${LAST} * var(--u)))`;
  return (
    <div className="relative h-[calc(19*var(--u))]">
      <div
        data-sheet=""
        aria-hidden="true"
        className="bg-bg-surface text-ink-primary absolute top-0 h-[calc(8.5*var(--u))] w-[calc(9*var(--u))] [filter:drop-shadow(var(--sh-leaf))]"
        style={{ left: place(0) }}
      >
        <span className="bg-print-brick block h-[calc(2*var(--u))]" />
        <span className="heading-page block px-3 pt-[calc(1.1*var(--u))] text-center text-[length:calc(1.6*var(--u))] leading-[calc(2.1*var(--u))]">
          {day}
        </span>
      </div>
      <span
        aria-hidden="true"
        className="bg-ink-primary absolute top-[calc(8.5*var(--u))] left-0 h-0.5"
        style={{ width: place(0) }}
      />
      <span
        aria-hidden="true"
        className="bg-accent absolute top-[calc(8.5*var(--u))] right-0 h-2"
        style={{ left: place(0) }}
      />
      {Array.from({ length: last - first + 1 }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="bg-ink-primary absolute top-[calc(8.5*var(--u))] h-4 w-0.5"
          style={{ left: place(first + index) }}
        />
      ))}
      <ol>
        {marks.map(({ at, label }) => (
          <li
            key={at}
            className={cn(
              "border-ink-primary absolute top-[calc(8.5*var(--u))] border-l-2 pl-3",
              at === 0 ? "h-0" : "pt-[calc(2.5*var(--u))]",
            )}
            style={{ left: place(at) }}
          >
            {at === 0 ? (
              <span className="sr-only">{label}</span>
            ) : (
              <>
                <DayCount
                  days={Math.abs(at)}
                  className="block text-[length:calc(4.5*var(--u))] leading-[calc(4.75*var(--u))]"
                />
                <span className="text-sub block font-semibold whitespace-nowrap">{label}</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Terms that follow one another on one line, every day of them drawn; what starts each stands where it begins. */
export function TermLine({ spans, end }: Omit<Block<"terms">, "kind">) {
  return (
    <ol
      className="grid gap-x-[calc(4*var(--u))]"
      style={{ gridTemplateColumns: spans.map(({ days }) => `${days}fr`).join(" ") }}
    >
      {spans.map(({ from, days, label, note }, index) => (
        <li key={from}>
          <DayCount
            days={days}
            className="block text-[length:calc(7.5*var(--u))] leading-[calc(8.5*var(--u))]"
          />
          <p className="text-support flex justify-between gap-x-4">
            <span>{from}</span>
            {index === spans.length - 1 ? <span>{end}</span> : null}
          </p>
          <div className="relative mt-2">
            <Days days={days} className="h-[calc(3.25*var(--u))]" />
            {index < spans.length - 1 ? (
              <span
                aria-hidden="true"
                className="border-accent absolute top-1/2 left-full w-[calc(4*var(--u))] border-t-2 border-dashed"
              />
            ) : null}
          </div>
          <p className="text-sub mt-4 font-semibold">{label}</p>
          {note ? (
            <p className="text-support text-ink-secondary mt-0.5 max-w-[30rem] text-pretty">
              <RichText text={note} />
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
