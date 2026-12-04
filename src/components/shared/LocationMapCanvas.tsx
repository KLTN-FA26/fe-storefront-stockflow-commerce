"use client";

import "@goongmaps/goong-js/dist/goong-js.css";

import goongjs from "@goongmaps/goong-js";
import { useEffect, useRef } from "react";

import { GOONG_MAP_OVERVIEW, GOONG_MAP_STYLE, GOONG_MAP_ZOOM } from "@/lib/map/config";

import type { Map as GoongMap, Marker as GoongMarker } from "@goongmaps/goong-js";

export interface MapPoint {
  latitude: number;
  longitude: number;
}

export interface LocationMapCanvasProps {
  apiKey: string;
  /** Where the pin stands; none → the overview of Vietnam without a pin (tap to place one when `draggable`). */
  point: MapPoint | null;
  draggable: boolean;
  pinLabel: string;
  /** A dragged or tapped pin; `false` puts the pin back where it was (the point was refused). */
  onPinMove?: ((point: MapPoint) => boolean) | undefined;
  /** No WebGL, or the map could not start (e.g. a refused key): the map is taken away. */
  onFail: () => void;
}

// ~1 cm: a point the pin already stands on is not flown to again.
const SAME_POINT = 1e-7;
const at = (point: MapPoint): [number, number] => [point.longitude, point.latitude];

/** The spot of a map click (`event.lngLat`), or null for anything else. */
function clickedPoint(event: unknown): MapPoint | null {
  if (typeof event !== "object" || event === null || !("lngLat" in event)) return null;
  const { lngLat } = event as { lngLat: unknown };
  if (typeof lngLat !== "object" || lngLat === null) return null;
  const { lat, lng } = lngLat as { lat?: unknown; lng?: unknown };
  return typeof lat === "number" && typeof lng === "number"
    ? { latitude: lat, longitude: lng }
    : null;
}

/**
 * The Goong map itself. Loaded only in the browser, on demand (see `LocationMap`), so goong-js never
 * reaches the server render nor the bundles of pages without a map.
 */
export default function LocationMapCanvas({
  apiKey,
  point,
  draggable,
  pinLabel,
  onPinMove,
  onFail,
}: LocationMapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<GoongMap | null>(null);
  const marker = useRef<GoongMarker | null>(null);
  /** Puts a new pin on the map that is up (set while it is). */
  const place = useRef<((spot: MapPoint) => void) | null>(null);
  // Latest props for the listeners bound once, when the map is made.
  const latest = useRef({ point, draggable, onPinMove, onFail });
  useEffect(() => {
    latest.current = { point, draggable, onPinMove, onFail };
  });

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    if (!goongjs.supported()) {
      latest.current.onFail();
      return;
    }
    goongjs.accessToken = apiKey;
    const start = latest.current.point;
    const created = new goongjs.Map({
      container: element,
      style: GOONG_MAP_STYLE,
      center: start ? at(start) : GOONG_MAP_OVERVIEW.center,
      zoom: start ? GOONG_MAP_ZOOM : GOONG_MAP_OVERVIEW.zoom,
    });
    created.addControl(new goongjs.NavigationControl({ showCompass: false }));
    // An error before the map ever loaded (key refused, style unreachable) leaves an empty box: drop it.
    created.on("error", () => {
      if (!created.loaded()) latest.current.onFail();
    });

    // The pin back where the point is — or gone, when there is no point yet.
    const restore = () => {
      const { point: kept } = latest.current;
      if (kept) marker.current?.setLngLat(at(kept));
      else {
        marker.current?.remove();
        marker.current = null;
      }
    };
    const report = (moved: MapPoint) => {
      const accepted = latest.current.onPinMove?.(moved) ?? false;
      if (!accepted) restore();
    };
    const placePin = (spot: MapPoint) => {
      const pin = new goongjs.Marker().setLngLat(at(spot)).addTo(created);
      pin.setDraggable(latest.current.draggable);
      const pinElement = pin.getElement();
      pinElement.setAttribute("role", "img");
      pinElement.setAttribute("aria-label", pinLabel);
      pin.on("dragend", () => {
        const { lng, lat } = pin.getLngLat();
        report({ latitude: lat, longitude: lng });
      });
      marker.current = pin;
    };
    place.current = placePin;

    if (start) placePin(start);
    // Tapping the map sets the pin there too (an editable map only).
    created.on("click", (event) => {
      if (!latest.current.draggable) return;
      const spot = clickedPoint(event);
      if (!spot) return;
      if (marker.current) marker.current.setLngLat(at(spot));
      else placePin(spot);
      report(spot);
    });
    map.current = created;
    return () => {
      created.remove();
      map.current = null;
      marker.current = null;
      place.current = null;
    };
  }, [apiKey, pinLabel]);

  useEffect(() => {
    marker.current?.setDraggable(draggable);
  }, [draggable]);

  // A new point (a picked suggestion): fly there with the pin. A point the pin was dragged / tapped to stays put.
  const latitude = point?.latitude ?? null;
  const longitude = point?.longitude ?? null;
  useEffect(() => {
    const shown = map.current;
    if (!shown) return;
    if (latitude === null || longitude === null) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const pin = marker.current;
    if (pin) {
      const now = pin.getLngLat();
      if (Math.abs(now.lat - latitude) < SAME_POINT && Math.abs(now.lng - longitude) < SAME_POINT)
        return;
      pin.setLngLat([longitude, latitude]);
    } else {
      // The map opened without a point: the first one brings the pin.
      place.current?.({ latitude, longitude });
    }
    shown.flyTo({
      center: [longitude, latitude],
      zoom: Math.max(shown.getZoom(), GOONG_MAP_ZOOM),
    });
  }, [latitude, longitude]);

  return <div ref={container} className="size-full" />;
}
