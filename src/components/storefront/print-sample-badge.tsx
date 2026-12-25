"use client";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { useAwaitingPrintSamples, waitingRoundCount } from "@/lib/print-samples";

import { CountMark } from "./count-mark";

/**
 * How many print sample rounds wait for the customer's answer, on the navigation item of the samples page. Nothing
 * while it loads or when the BE refuses (a customer whose profile is not ACTIVE sees no samples, 13 BR-03).
 */
export function PrintSampleBadge({ placement }: { placement: "corner" | "inline" }) {
  const { data } = useAwaitingPrintSamples();
  const count = waitingRoundCount(data);
  return (
    <CountMark
      count={count}
      label={L.navBadge(count)}
      className={
        placement === "corner" ? "pointer-events-none absolute -top-1 -right-1" : undefined
      }
    />
  );
}
