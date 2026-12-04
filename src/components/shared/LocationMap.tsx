"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { LOCATION_MAP_LABELS } from "@/constants/location-map";
import { cn } from "@/lib/utils";

import { useMapKey } from "./MapKeyProvider";
import { Skeleton } from "./Skeleton";

import type { MapPoint } from "./LocationMapCanvas";

export type { MapPoint };

// Browser-only and fetched when a map is first shown: no SSR, no goong-js in other pages' bundles.
const LocationMapCanvas = dynamic(() => import("./LocationMapCanvas"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none ring-0" />,
});

interface LocationMapProps {
  /** Where the pin stands. None → no map (nothing to show yet). */
  point: MapPoint | null | undefined;
  /** Let the customer drag the pin; moving it is never required. */
  draggable?: boolean;
  /** A dragged pin; return `false` to refuse it (the pin goes back). */
  onPinMove?: (point: MapPoint) => boolean;
  /** Defaults to the key the page hands down (`MapKeyProvider`, read on the server). Empty → no map. */
  apiKey?: string;
  className?: string;
}

/**
 * A Goong map with one pin. Shown only with a map key and a point; without them, or if the map cannot
 * start, nothing is rendered and the surrounding form works as before.
 */
export function LocationMap({
  point,
  draggable = false,
  onPinMove,
  apiKey: givenKey,
  className,
}: LocationMapProps) {
  const pageKey = useMapKey();
  const apiKey = givenKey ?? pageKey;
  const [failed, setFailed] = useState(false);
  if (!apiKey || !point || failed) return null;
  return (
    <div
      role="region"
      aria-label={LOCATION_MAP_LABELS.map}
      className={cn(
        "border-border-default bg-bg-subtle h-56 w-full overflow-hidden rounded-[var(--r-md)] border sm:h-72",
        className,
      )}
    >
      <LocationMapCanvas
        apiKey={apiKey}
        point={point}
        draggable={draggable}
        pinLabel={LOCATION_MAP_LABELS.pin}
        onPinMove={onPinMove}
        onFail={() => setFailed(true)}
      />
    </div>
  );
}
