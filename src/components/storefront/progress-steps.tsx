import { cn } from "@/lib/cn";

import { StepMark } from "./step-mark";

/** `skipped`: passed without being needed (nothing due at signing, a step the flow did not take). */
export type ProgressStepsState = "done" | "current" | "todo" | "skipped";

export interface ProgressStepsItem {
  key: string;
  label: string;
  state: ProgressStepsState;
  /** One short line under the label: a date, "2/3". */
  detail?: string | null | undefined;
  /** A warning dot on the step (late, overdue); its meaning is read out by `alertLabel`. */
  alert?: boolean | undefined;
  /** The step waits for the customer: label stands out, `emphasisLabel` under it. */
  emphasis?: boolean | undefined;
}

const SR_STATE: Record<ProgressStepsState, string> = {
  done: " (đã xong)",
  current: " (hiện tại)",
  todo: " (chưa tới)",
  skipped: " (bỏ qua)",
};

/**
 * How far something has come, step by step with a day or a count under each: the line of the lists (`PathLine`), wide
 * enough to be read. It is filled as far as the work has come, and the marks of the order's docket say which steps are
 * behind it and which it stands at.
 */
export function ProgressSteps({
  steps,
  ariaLabel,
  alertLabel = "Trễ hạn",
  emphasisLabel,
}: {
  steps: readonly ProgressStepsItem[];
  ariaLabel: string;
  alertLabel?: string;
  emphasisLabel?: string;
}) {
  const reached = steps.findLastIndex((step) => step.state !== "todo");
  return (
    <ol className="grid auto-cols-fr grid-flow-col gap-x-1.5" aria-label={ariaLabel}>
      {steps.map((step, index) => {
        const current = step.state === "current";
        return (
          <li key={step.key} aria-current={current ? "step" : undefined} className="min-w-0">
            <span
              aria-hidden="true"
              className={cn(
                "block h-1.5 rounded-full",
                index > reached ? "bg-border-default" : "bg-accent",
              )}
            />
            <span
              className={cn(
                "text-note mt-2 flex items-center gap-1.5 pr-3 leading-snug",
                index > reached || step.state === "skipped"
                  ? "text-ink-secondary"
                  : "font-semibold",
              )}
            >
              {step.state === "done" || current ? (
                <StepMark state={current ? "now" : "done"} className="size-[1.125rem]" />
              ) : null}
              <span className="min-w-0">
                {step.label}
                <span className="sr-only">
                  {SR_STATE[step.state]}
                  {step.alert ? ` (${alertLabel})` : ""}
                </span>
              </span>
              {step.alert ? (
                <span
                  aria-hidden="true"
                  data-testid="progress-step-alert"
                  className="bg-warning size-2 shrink-0 rounded-full"
                />
              ) : null}
            </span>
            {step.emphasis && emphasisLabel ? (
              <span className="text-note text-accent block pr-3 font-semibold">
                {emphasisLabel}
              </span>
            ) : null}
            {step.detail ? (
              <span className="text-note text-ink-secondary block pr-3 tabular-nums">
                {step.detail}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
