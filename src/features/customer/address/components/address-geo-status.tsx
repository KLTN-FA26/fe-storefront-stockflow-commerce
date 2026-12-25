import { MapPin } from "lucide-react";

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
      className="text-note text-ink-secondary flex items-center gap-1.5"
    >
      <MapPin aria-hidden="true" className="size-4 shrink-0" />
      {located ? ADDRESS_GEO_LABELS.located : ADDRESS_GEO_LABELS.notLocated}
    </p>
  );
}
