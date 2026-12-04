"use client";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { useAwaitingPrintSamples, waitingRoundCount } from "@/lib/print-samples";

/**
 * How many print sample rounds wait for the customer's answer, on the navigation item of the samples page. Nothing
 * while it loads or when the BE refuses (a customer whose profile is not ACTIVE sees no samples, 13 BR-03).
 */
export function PrintSampleBadge({ placement }: { placement: "corner" | "inline" }) {
  const { data } = useAwaitingPrintSamples();
  const count = waitingRoundCount(data);
  if (count === 0) return null;
  return (
    <span
      role="status"
      aria-label={L.navBadge(count)}
      className={cn(
        "bg-danger text-ink-inverse flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums",
        placement === "corner" && "pointer-events-none absolute -top-1 -right-1",
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
