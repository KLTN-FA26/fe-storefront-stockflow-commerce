import { StepMark } from "@/components/storefront/step-mark";
import { cn } from "@/lib/cn";

import type { ProgressStepsItem, ProgressStepsState } from "@/components/storefront/progress-steps";

/** The clerk's mark of a step that is done or stands now; an empty ring, to be marked, for one that is neither. */
function Mark({ state }: { state: ProgressStepsState }) {
  if (state === "done" || state === "current")
    return (
      <StepMark state={state === "done" ? "done" : "now"} className="text-ink-primary size-5.5" />
    );
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="text-border-strong size-5.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

/**
 * The steps of a request one under another, as they fit on a slip of paper: marked off like the papers of an order, with
 * what is known of the step it stands at.
 */
export function ProgressList({
  steps,
  label,
  alertLabel,
}: {
  steps: readonly ProgressStepsItem[];
  label: string;
  alertLabel: string;
}) {
  return (
    <ol aria-label={label} className="text-note grid gap-2.5">
      {steps.map(({ key, label: name, state, detail, alert }) => {
        const current = state === "current";
        return (
          <li key={key} aria-current={current ? "step" : undefined} className="flex gap-3">
            <Mark state={state} />
            <div>
              <p
                className={cn(
                  current && "font-semibold",
                  state !== "done" && !current && "text-ink-secondary",
                )}
              >
                {name}
                {alert ? <span className="text-danger-ink">, {alertLabel}</span> : null}
              </p>
              {detail ? <p className="text-ink-secondary tabular-nums">{detail}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
