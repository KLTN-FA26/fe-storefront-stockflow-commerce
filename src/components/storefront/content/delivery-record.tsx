import { cn } from "@/lib/cn";
import { DELIVERY_RECORD } from "@/content/pages/delivery";

import { Sheet } from "./sheet";

const COLUMNS = "grid grid-cols-[1.1fr_2fr_1fr_1fr] gap-x-4";
/** Lines nobody has written on: the record is a form, not somebody's delivery. */
const LINES = 3;

/** The number of an act, on the record where it is done and again beside what it says. */
function Mark({ at, className }: { at: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-print-brick text-stock-white text-note grid size-7 shrink-0 place-items-center rounded-full font-semibold tabular-nums",
        className,
      )}
    >
      {at}
    </span>
  );
}

/** The delivery record with its three places to be filled in, and beside it what is done at each of them. */
export function DeliveryRecord() {
  const { title, head, missing, signatures, acts } = DELIVERY_RECORD;
  return (
    <div className="grid grid-cols-9 items-center gap-x-6">
      <Sheet title={title} className="col-span-5">
        <div aria-hidden="true">
          <div className={cn(COLUMNS, "text-note text-ink-secondary pt-4 pb-2")}>
            {head.map((cell) => (
              <span
                key={cell}
                className="last:text-ink-primary whitespace-nowrap last:font-semibold"
              >
                {cell}
              </span>
            ))}
          </div>
          <div className="relative">
            {Array.from({ length: LINES }, (_, line) => (
              <div key={line} className={cn(COLUMNS, "border-border-default border-t py-3")}>
                <span className="bg-border-default h-2.5 w-4/5" />
                <span
                  className="bg-border-default h-2.5"
                  style={{ width: `${[78, 92, 64][line] ?? 80}%` }}
                />
                <span className="bg-border-default h-2.5 w-1/2" />
                <span className="border-print-brick -my-1.5 h-6 border-2" />
              </div>
            ))}
            <Mark at={1} className="absolute top-1/2 -right-12 -translate-y-1/2" />
          </div>
          <div className="border-border-strong relative mt-1 border-t pt-3">
            <p className="text-note text-ink-secondary">{missing}</p>
            <span className="border-border-strong mt-7 block border-b" />
            <Mark at={2} className="absolute top-1/2 -right-12 -translate-y-1/2" />
          </div>
          <div className="relative mt-6 grid grid-cols-2 gap-x-6">
            {signatures.map((side) => (
              <p
                key={side}
                className="border-border-strong text-note text-ink-secondary h-20 border px-3 pt-2"
              >
                {side}
              </p>
            ))}
            <Mark at={3} className="absolute top-1/2 -right-12 -translate-y-1/2" />
          </div>
        </div>
      </Sheet>
      <ol className="col-span-4 space-y-7 pl-8">
        {acts.map((act, index) => (
          <li key={act.title} className="grid grid-cols-[2.75rem_1fr]">
            <Mark at={index + 1} />
            <div>
              <p className="text-sub font-semibold">{act.title}</p>
              <p className="text-support mt-1 text-pretty">{act.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
