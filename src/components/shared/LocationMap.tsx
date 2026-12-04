"use client";

import { Component } from "react";

import { LOCATION_MAP_LABELS } from "@/constants/location-map";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { useMapKey } from "./MapKeyProvider";
import { Skeleton } from "./Skeleton";

import type { LocationMapCanvasProps, MapPoint } from "./LocationMapCanvas";

export type { MapPoint };

type CanvasComponent = typeof import("./LocationMapCanvas").default;

// Import after mount so Goong stays browser-only. A fresh import on retry also recovers chunk errors.
class MapCanvasLoader extends Component<
  Omit<LocationMapCanvasProps, "onFail">,
  { failed: boolean; Canvas: CanvasComponent | null }
> {
  override state: { failed: boolean; Canvas: CanvasComponent | null } = {
    failed: false,
    Canvas: null,
  };
  private active = false;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidMount() {
    this.active = true;
    this.load();
  }

  override componentWillUnmount() {
    this.active = false;
  }

  private load = () => {
    void import("./LocationMapCanvas").then(
      ({ default: Canvas }) => {
        if (this.active) this.setState({ Canvas });
      },
      () => {
        if (this.active) this.setState({ failed: true });
      },
    );
  };

  override render() {
    const { failed, Canvas } = this.state;
    if (failed) {
      return (
        <div className="flex size-full flex-col items-center justify-center gap-3 p-4">
          <p role="alert" className="text-ink-secondary text-sm">
            {LOCATION_MAP_LABELS.error}
          </p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => this.setState({ failed: false, Canvas: null }, this.load)}
          >
            {LOCATION_MAP_LABELS.retry}
          </Button>
        </div>
      );
    }
    return Canvas ? (
      <Canvas {...this.props} onFail={() => this.setState({ failed: true })} />
    ) : (
      <Skeleton className="size-full rounded-none ring-0" />
    );
  }
}

interface LocationMapProps {
  /**
   * Where the pin stands. None → a read-only map has nothing to show (no map); a `draggable` one shows Vietnam
   * without a pin, for the customer to tap a spot.
   */
  point: MapPoint | null | undefined;
  /** Let the customer drag the pin, or tap the map to set it; moving it is never required. */
  draggable?: boolean;
  /** A dragged or tapped pin; return `false` to refuse it (the pin goes back). */
  onPinMove?: (point: MapPoint) => boolean;
  /** Defaults to the key the page hands down (`MapKeyProvider`, read on the server). Empty → no map. */
  apiKey?: string;
  className?: string;
}

/**
 * A Goong map with one pin. Shown only with a map key, and a point unless the customer may set one (`draggable`), with
 * retry when loading fails.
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
  if (!apiKey || (!point && !draggable)) return null;
  return (
    <div
      role="region"
      aria-label={LOCATION_MAP_LABELS.map}
      className={cn(
        "border-border-default bg-bg-subtle h-56 w-full overflow-hidden rounded-[var(--r-md)] border sm:h-72",
        className,
      )}
    >
      <MapCanvasLoader
        apiKey={apiKey}
        point={point ?? null}
        draggable={draggable}
        pinLabel={LOCATION_MAP_LABELS.pin}
        onPinMove={onPinMove}
      />
    </div>
  );
}
