import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

/** It waits for the customer: the one label of the chat, a slip of kraft paper, in the list and on the paper alike. */
export function TurnTag({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "bg-stock-kraft text-stock-ink text-note inline-block rounded-[var(--r-sm)] px-2 py-0.5 leading-snug font-medium",
        className,
      )}
    >
      {children}
    </span>
  );
}
