import { cn } from "@/lib/cn";

import { RichText } from "./rich-text";

import type { HandoverStep } from "@/content/types";

const SIDES = { customer: "Khách hàng", company: "Công ty" } as const;

/** How many columns a step's words may take: until the next step of the same side, two at the most. */
function room(steps: readonly HandoverStep[], index: number): number {
  const next = steps.findIndex((step, at) => at > index && step.who === steps[index]?.who);
  return Math.min(2, (next < 0 ? steps.length : next) - index);
}

/**
 * A procedure as one line. It runs along the top while the customer acts and along the foot while the company does, and
 * crosses where the matter is handed over, so who has to do something is seen before a word is read.
 */
export function Handover({ steps }: { steps: readonly HandoverStep[] }) {
  const rooms = steps.map((_, index) => room(steps, index));
  return (
    <ol
      className="grid grid-rows-[auto_3.75rem_auto]"
      style={{ gridTemplateColumns: rooms.map((of) => (of === 1 ? "1.45fr" : "1fr")).join(" ") }}
    >
      {steps.map((step, index) => {
        const customer = step.who === "customer";
        const next = steps[index + 1];
        return (
          <li
            key={step.title}
            className="pointer-events-none row-span-3 row-start-1 grid grid-cols-subgrid grid-rows-subgrid"
            style={{ gridColumn: `${index + 1} / span ${rooms[index]}` }}
          >
            <div
              className={cn(
                "pointer-events-auto col-span-full pr-7",
                customer ? "row-start-1 self-end pb-4" : "row-start-3 pt-4",
              )}
            >
              <p
                className={cn(
                  "text-note",
                  customer ? "font-semibold text-(--yours)" : "text-ink-secondary",
                )}
              >
                {step.by ?? SIDES[step.who]}
              </p>
              <p className="text-sub font-semibold text-pretty">
                <span className="tabular-nums">{index + 1}.</span> {step.title}
              </p>
              {step.text ? (
                <p className="text-support text-ink-secondary mt-1 max-w-[24rem] text-pretty">
                  <RichText text={step.text} />
                </p>
              ) : null}
            </div>
            <span
              aria-hidden="true"
              className={cn(
                "relative col-start-1 row-start-2",
                customer ? "border-t-4 border-(--yours)" : "border-ink-primary border-b-4",
                step.optional && "border-dashed",
                next && next.who !== step.who && "border-r-4",
              )}
            >
              {next ? null : (
                <svg
                  viewBox="0 0 12 20"
                  className={cn(
                    "absolute right-0 h-5 w-3 translate-x-1/2",
                    customer
                      ? "top-[-0.75rem] text-(--yours)"
                      : "text-ink-primary bottom-[-0.75rem]",
                  )}
                >
                  <path d="M0 0L12 10L0 20Z" fill="currentColor" />
                </svg>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
