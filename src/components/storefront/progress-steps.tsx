import { cn } from "@/lib/cn";
import { Check, Minus } from "lucide-react";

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
 * A horizontal stepper with a date or count under each step, drawn as the order page's `OrderStepper`
 * (same dots, line and type): the quote request's progress and an order's progress by delivery batch
 * share it. Presentational only: the caller turns its BE steps into items.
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
  return (
    <ol className="grid auto-cols-fr grid-flow-col" aria-label={ariaLabel}>
      {steps.map((step, index) => {
        const done = step.state === "done";
        const current = step.state === "current";
        const skipped = step.state === "skipped";
        const reached = steps.slice(index).some((later) => later.state !== "todo");
        return (
          <li
            key={step.key}
            aria-current={current ? "step" : undefined}
            className="relative flex flex-col items-center gap-2 px-0.5 text-center"
          >
            {index > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-3 right-[calc(50%+0.75rem)] h-0.5 w-[calc(100%-1.5rem)] -translate-y-1/2",
                  reached ? "bg-positive" : "bg-border-default",
                )}
              />
            )}
            <span
              className={cn(
                "relative flex size-6 items-center justify-center rounded-full border-2",
                done && "border-positive bg-positive text-ink-inverse",
                current && "border-accent bg-bg-surface",
                skipped && "border-border-strong bg-bg-subtle text-ink-tertiary",
                step.state === "todo" && "border-border-strong bg-bg-surface",
              )}
            >
              {done && <Check aria-hidden className="size-3.5" />}
              {current && <span className="bg-accent size-2 rounded-full" />}
              {skipped && <Minus aria-hidden className="size-3.5" />}
              {step.alert ? (
                <span
                  data-testid="progress-step-alert"
                  className="bg-warning border-bg-surface absolute -top-1 -right-1 size-2.5 rounded-full border-2"
                />
              ) : null}
            </span>
            <span
              className={cn(
                "text-xs leading-tight",
                current || step.emphasis ? "text-accent font-semibold" : "text-ink-secondary",
                skipped && "text-ink-tertiary",
              )}
            >
              {step.label}
              <span className="sr-only">
                {SR_STATE[step.state]}
                {step.alert ? ` (${alertLabel})` : ""}
              </span>
            </span>
            {step.emphasis && emphasisLabel ? (
              <span className="text-accent -mt-1 text-xs font-medium">{emphasisLabel}</span>
            ) : null}
            {step.detail ? (
              <span className="text-ink-tertiary -mt-1 text-xs tabular-nums">{step.detail}</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
