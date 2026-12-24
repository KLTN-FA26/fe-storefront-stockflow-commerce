import Link from "next/link";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface DocumentChainStep {
  label: string;
  /** The document's number or a short summary; absent while the document does not exist yet. */
  detail?: ReactNode;
  /** The detail is a document number: the mono face every number has on these pages. */
  code?: boolean;
  /** A status chip shown on its own line under the detail, so a long number and a chip never share one line. */
  status?: ReactNode;
  href?: string | undefined;
  /** The page the customer is on: its label is emphasised; the dot still shows progress, never "you are here". */
  current?: boolean;
  /**
   * Progress of the step: done (ticked), active (under way, e.g. a contract awaiting signature, payments not all
   * made) or todo (hollow). Defaults to done when the step has a detail, todo otherwise; a pointer such as
   * "Xem ở đơn" passes todo.
   */
  state?: DocumentChainState;
}

export type DocumentChainState = "done" | "active" | "todo";

/**
 * The documents of one deal as a stepper: quote → order → contract → payments → invoice. Every step is centred in
 * an equal column and the connector runs from one dot's centre to the next. The dots and connectors show progress
 * only, by one rule: a connector is coloured when the step it leads to is done or under way. Mixing in a "you are
 * here" dot made the colours look random, so the page the customer is on is marked by its label alone. Documents
 * already known by the page; absent documents never create a request.
 */
export function DocumentChain({ steps }: { steps: readonly DocumentChainStep[] }) {
  return (
    <nav
      aria-label="Chứng từ liên quan"
      className="border-border-default bg-bg-surface overflow-x-auto rounded-[var(--r-lg)] border"
    >
      <ol
        className="grid min-w-[44rem] px-2 py-4"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((step, index) => {
          const reached = step.detail != null && step.detail !== "";
          const state = step.state ?? (reached ? "done" : "todo");
          const next = steps[index + 1];
          const nextState = next ? (next.state ?? (next.detail ? "done" : "todo")) : "todo";
          const last = index === steps.length - 1;
          const linked = Boolean(step.href) && reached && !step.current;
          const text = (
            <>
              <span
                className={cn(
                  "block text-xs",
                  step.current ? "text-ink-primary font-semibold" : "text-ink-tertiary font-medium",
                )}
              >
                {step.label}
              </span>
              <span
                className={cn(
                  "mt-0.5 block truncate text-sm tabular-nums",
                  !reached && "text-ink-tertiary",
                  reached && step.code && "font-mono",
                  reached && (linked ? "text-accent" : "text-ink-primary font-medium"),
                )}
              >
                {reached ? step.detail : "Chưa có"}
              </span>
              {step.status ? (
                <span className="mt-1.5 flex justify-center">{step.status}</span>
              ) : null}
            </>
          );
          return (
            <li
              key={step.label}
              className="relative min-w-0 px-2 text-center"
              aria-current={step.current ? "step" : undefined}
            >
              {last ? null : (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-3 right-[calc(-50%+1rem)] left-[calc(50%+1rem)] h-0.5 -translate-y-1/2 rounded-full",
                    nextState === "todo" ? "bg-border-default" : "bg-positive",
                  )}
                />
              )}
              <span
                aria-hidden
                className={cn(
                  "relative mx-auto flex size-6 items-center justify-center rounded-full border-2",
                  state === "done" && "border-positive bg-positive text-ink-inverse",
                  state === "active" && "border-accent bg-bg-surface",
                  state === "todo" && "border-border-strong bg-bg-surface",
                )}
              >
                {state === "done" ? (
                  <Check className="size-3.5" strokeWidth={3} />
                ) : state === "active" ? (
                  <span className="bg-accent size-2 rounded-full" />
                ) : null}
              </span>
              <div className="mt-2.5">
                {linked ? (
                  <Link
                    href={step.href!}
                    className="focus-visible:ring-accent -m-1 block rounded-[var(--r-sm)] p-1 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {text}
                  </Link>
                ) : (
                  <div>{text}</div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
