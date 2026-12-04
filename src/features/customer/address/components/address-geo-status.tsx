import { MapPin } from "lucide-react";

import { cn } from "@/lib/utils";

import { ADDRESS_GEO_LABELS } from "../labels";

/**
 * The neutral line under the street field (kltn-docs 18 BR-13): whether the address has a point on the
 * map. Never a warning — a missing point does not block saving. Not a lifecycle status, so no StatusBadge.
 */
export function AddressGeoStatus({ id, located }: { id: string; located: boolean }) {
  return (
    <p
      id={id}
      aria-live="polite"
      className={cn(
        "flex items-center gap-1 text-xs",
        located ? "text-ink-secondary" : "text-ink-tertiary",
      )}
    >
      <MapPin aria-hidden className="size-3.5 shrink-0" />
      {located ? ADDRESS_GEO_LABELS.located : ADDRESS_GEO_LABELS.notLocated}
    </p>
  );
}
