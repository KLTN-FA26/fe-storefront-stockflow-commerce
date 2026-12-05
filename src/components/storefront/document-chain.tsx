import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface DocumentChainStep {
  label: string;
  detail?: ReactNode;
  href?: string | undefined;
  current?: boolean;
}

/** Documents already known by the page; absent documents never create a request. */
export function DocumentChain({ steps }: { steps: readonly DocumentChainStep[] }) {
  return (
    <nav
      aria-label="Chứng từ liên quan"
      className="border-border-default bg-bg-surface overflow-x-auto rounded-[var(--r-lg)] border"
    >
      <ol className="flex min-w-max items-center gap-3 px-4 py-3">
        {steps.map((step, index) => {
          const content = (
            <>
              <span className="text-xs font-medium">{step.label}</span>
              <span className="text-sm">{step.detail ?? "—"}</span>
            </>
          );
          return (
            <li
              key={step.label}
              className="flex items-center gap-3"
              aria-current={step.current ? "step" : undefined}
            >
              {index > 0 ? (
                <ArrowRight aria-hidden className="text-ink-tertiary size-4 shrink-0" />
              ) : null}
              {step.href ? (
                <Link
                  href={step.href}
                  className="text-accent focus-visible:ring-accent flex min-h-11 flex-col justify-center gap-1 rounded-[var(--r-sm)] hover:underline focus-visible:ring-2 focus-visible:outline-none"
                >
                  {content}
                </Link>
              ) : (
                <div
                  className={cn(
                    "flex min-h-11 flex-col justify-center gap-1",
                    step.detail ? "text-ink-primary" : "text-ink-tertiary",
                  )}
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
